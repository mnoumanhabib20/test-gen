import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { SavedDriveFile } from '../types';
import { DRIVE_FOLDER_NAME, parseTestFilenameMeta } from './testHelpers';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope(DRIVE_SCOPE);
provider.setCustomParameters({ prompt: 'select_account' });

// In-memory access token cache (never persisted to localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please reconnect Google Drive.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export function mapAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const raw = error instanceof Error ? error.message : String(error || '');
  const lower = `${code} ${raw}`.toLowerCase();

  if (lower.includes('access_denied') || lower.includes('verification')) {
    return 'This Google account is not yet listed as a Test User for this project. Use Email Login/Signup, add this account as a Test User in Google Cloud Console, or continue as a Guest.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please double-check and try again.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password). You can continue with Google or Guest Mode for now.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in window was closed before finishing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up was blocked by your browser. Allow pop-ups for this site and retry.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please sign out and sign back in first, then update your password.';
  }
  return raw || 'Authentication failed. Please try again.';
}

export function initAuth(
  onAuthSuccess: (user: User, token: string | null) => void,
  onAuthFailure: () => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onAuthSuccess(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: User; accessToken: string | null }> {
  isSigningIn = true;
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    cachedAccessToken = null;
    return { user: credential.user, accessToken: null };
  } finally {
    isSigningIn = false;
  }
}

export async function signUpWithEmail(params: {
  name?: string;
  email: string;
  password: string;
}): Promise<{ user: User; accessToken: string | null }> {
  isSigningIn = true;
  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      params.email.trim(),
      params.password
    );
    const trimmedName = params.name?.trim();
    if (trimmedName) {
      await updateProfile(credential.user, { displayName: trimmedName });
    }
    cachedAccessToken = null;
    return { user: credential.user, accessToken: null };
  } finally {
    isSigningIn = false;
  }
}

export async function resetUserPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in first to update your password.');
  }
  await updatePassword(current, newPassword);
}

export async function signInWithGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Google Sign-In completed, but no Drive access token was granted. Please try again and allow Drive file access.'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function reconnectDriveToken(): Promise<{
  user: User;
  accessToken: string;
}> {
  return signInWithGoogleDrive();
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
  cachedAccessToken = null;
}

function folderStorageKey(uid: string): string {
  return `clarity_test_drive_folder_${uid}`;
}

async function driveFetch(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError();
  }
  return res;
}

async function verifyFolderExists(
  accessToken: string,
  folderId: string
): Promise<boolean> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType,trashed`,
    accessToken
  );
  if (res.status === 404) return false;
  if (!res.ok) return false;
  const meta = (await res.json()) as {
    id?: string;
    mimeType?: string;
    trashed?: boolean;
  };
  return Boolean(meta.id && meta.mimeType === FOLDER_MIME && !meta.trashed);
}

export async function ensureDriveFolder(
  accessToken: string,
  userUid: string
): Promise<string> {
  const key = folderStorageKey(userUid);
  const cachedFolderId = localStorage.getItem(key);

  if (cachedFolderId) {
    const valid = await verifyFolderExists(accessToken, cachedFolderId);
    if (valid) return cachedFolderId;
    localStorage.removeItem(key);
  }

  // Search for existing folder created by this app
  const query = `name = '${DRIVE_FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`;
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&pageSize=10`;
  const searchRes = await driveFetch(searchUrl, accessToken);
  if (!searchRes.ok) {
    throw new Error('Could not check your Google Drive for the tests folder.');
  }
  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };

  if (searchData.files && searchData.files.length > 0) {
    const foundId = searchData.files[0].id;
    localStorage.setItem(key, foundId);
    return foundId;
  }

  // Create new dedicated folder
  const createRes = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: FOLDER_MIME,
        description: 'Generated exam papers saved by Clarity Test AI Test Generator',
      }),
    }
  );
  if (!createRes.ok) {
    throw new Error('Could not create the AI_Test_Generator_Tests folder in Google Drive.');
  }
  const created = (await createRes.json()) as { id: string };
  localStorage.setItem(key, created.id);
  return created.id;
}

export async function uploadBlobToDrive(params: {
  accessToken: string;
  folderId: string;
  filename: string;
  mimeType: string;
  blob: Blob;
}): Promise<{ id: string; name: string; webViewLink?: string }> {
  const metadata = {
    name: params.filename,
    parents: [params.folderId],
    mimeType: params.mimeType,
  };

  const boundary = `clarity_test_${Date.now().toString(36)}`;
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const metadataPart =
    `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(metadata);
  const mediaHeader =
    `${delimiter}Content-Type: ${params.mimeType}\r\n\r\n`;

  const multipartBody = new Blob(
    [metadataPart, mediaHeader, params.blob, closeDelimiter],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,size,createdTime',
    params.accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive upload failed (${res.status}). ${errText.slice(0, 140)}`);
  }

  return (await res.json()) as { id: string; name: string; webViewLink?: string };
}

export async function listSavedDriveTests(
  accessToken: string,
  folderId: string
): Promise<SavedDriveFile[]> {
  const query = `'${folderId}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`;
  const url =
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}` +
    `&orderBy=createdTime%20desc&pageSize=100` +
    `&fields=files(id,name,mimeType,size,createdTime,modifiedTime,webViewLink)`;

  const res = await driveFetch(url, accessToken);
  if (!res.ok) {
    throw new Error('Could not load saved tests from Google Drive.');
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      createdTime?: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  };

  return (data.files || []).map((file) => ({
    ...file,
    meta: parseTestFilenameMeta(file.name),
  }));
}

export async function downloadDriveFile(
  accessToken: string,
  fileId: string,
  filename: string
): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  if (!res.ok) {
    throw new Error(`Failed to download "${filename}" from Google Drive.`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
  if (!res.ok && res.status !== 204) {
    throw new Error('Could not delete file from Google Drive.');
  }
}

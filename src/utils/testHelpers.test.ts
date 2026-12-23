import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASS_LEVEL_GROUPS,
  buildStructuredFilename,
  calculateConfiguredTotalMarks,
  calculateTotalMarks,
  computeDashboardMetrics,
  extractRequestedPageRange,
  filterSavedTests,
  formatFileSize,
  getClassProfile,
  isRtlLanguage,
  parseAnalysisJson,
  parseGeneratedTestJson,
  parseTestFilenameMeta,
  suggestTimeAllowed,
  validateTestConfig,
  validateUploadFile,
} from './testHelpers';
import type { SavedDriveFile, TestConfig } from '../types';

test('buildStructuredFilename generates clean class_subject_school_date filename', () => {
  const filename = buildStructuredFilename({
    className: 'Class 9',
    subjectName: 'General Science',
    schoolName: 'Beaconhouse!',
    dateStr: '2026-12-22',
    format: 'pdf',
  });
  assert.equal(filename, 'Class9_GeneralScience_Beaconhouse_2026-12-22.pdf');
});

test('parseTestFilenameMeta extracts class, subject, school, date, and extension', () => {
  const meta = parseTestFilenameMeta('Class9_Science_Beaconhouse_2026-12-22.docx');
  assert.equal(meta.className, 'Class9');
  assert.equal(meta.subjectName, 'Science');
  assert.equal(meta.schoolName, 'Beaconhouse');
  assert.equal(meta.dateStr, '2026-12-22');
  assert.equal(meta.extension, 'docx');
});

test('validateUploadFile accepts PDFs, images, markdown, and rejects unsupported/oversized files', () => {
  const okPdf = validateUploadFile({ name: 'chapter3.pdf', size: 1024 * 500, type: 'application/pdf' });
  assert.equal(okPdf.ok, true);
  if (okPdf.ok) assert.equal(okPdf.kind, 'pdf');

  const okImg = validateUploadFile({ name: 'page.webp', size: 50000, type: 'image/webp' });
  assert.equal(okImg.ok, true);
  if (okImg.ok) assert.equal(okImg.kind, 'image');

  const okMd = validateUploadFile({ name: 'notes.md', size: 4000, type: 'text/markdown' });
  assert.equal(okMd.ok, true);
  if (okMd.ok) assert.equal(okMd.kind, 'text');

  const badExt = validateUploadFile({ name: 'archive.zip', size: 1000, type: 'application/zip' });
  assert.equal(badExt.ok, false);

  const tooBig = validateUploadFile({ name: 'huge.pdf', size: 20 * 1024 * 1024, type: 'application/pdf' });
  assert.equal(tooBig.ok, false);
});

test('parseAnalysisJson handles fenced JSON and gracefully falls back on plain prose', () => {
  const fenced = parseAnalysisJson(
    '```json\n{"detectedSubject":"Physics","detectedClass":"Class 10","chaptersOrTopics":["Optics","Current Electricity"],"summary":"Covers waves and circuits.","languageGuess":"English","confidenceNotes":"High clarity"}\n```'
  );
  assert.equal(fenced.detectedSubject, 'Physics');
  assert.deepEqual(fenced.chaptersOrTopics, ['Optics', 'Current Electricity']);

  const fallback = parseAnalysisJson('Plain text note about biology cells without JSON.');
  assert.equal(fallback.detectedSubject, 'General Studies');
  assert.ok(fallback.summary.includes('biology cells'));
});

test('parseGeneratedTestJson normalizes question types, options, and marks', () => {
  const cfg: TestConfig = {
    schoolName: 'City School',
    subjectName: 'Math',
    className: 'Class 8',
    language: 'English',
    mcqCount: 1,
    mcqMarks: 2,
    mcqLength: 'Short',
    shortCount: 1,
    shortMarks: 5,
    shortLength: 'Short',
    longCount: 0,
    longMarks: 10,
    longLength: 'Medium',
    difficulty: 'Medium',
    exportFormat: 'pdf',
    includeAnswerKey: true,
    timeAllowed: '',
    examDate: '2026-12-22',
    customInstructions: '',
  };

  const paper = parseGeneratedTestJson(
    JSON.stringify({
      questions: [
        {
          id: 'q1',
          type: 'mcq',
          question: '2 + 2 = ?',
          options: ['3', '4', '5', '6'],
          marks: 1,
          answer: 'B) 4',
          topic: 'Arithmetic',
        },
        {
          id: 'q2',
          type: 'short',
          question: 'Define prime number.',
          marks: 3,
          answer: 'A number > 1 with exactly two factors.',
          topic: 'Number Theory',
        },
      ],
    }),
    cfg
  );

  assert.equal(paper.questions.length, 2);
  assert.equal(calculateTotalMarks(paper.questions), 7);
  assert.equal(calculateConfiguredTotalMarks(cfg), 7);
  assert.equal(paper.questionLengths?.mcq, 'Short');
  assert.equal(paper.timeAllowed, '30 Minutes');
});

test('isRtlLanguage detects Urdu accurately', () => {
  assert.equal(isRtlLanguage('Urdu'), true);
  assert.equal(isRtlLanguage('English'), false);
  assert.equal(isRtlLanguage('Bilingual / Roman Urdu'), false);
});

test('validateTestConfig rejects zero question counts and missing school/subject', () => {
  const base: TestConfig = {
    schoolName: 'Academy',
    subjectName: 'Biology',
    className: 'Class 9',
    language: 'English',
    mcqCount: 0,
    mcqMarks: 1,
    mcqLength: 'Short',
    shortCount: 0,
    shortMarks: 3,
    shortLength: 'Short',
    longCount: 0,
    longMarks: 8,
    longLength: 'Medium',
    difficulty: 'Mixed',
    exportFormat: 'pdf',
    includeAnswerKey: true,
    timeAllowed: '1 Hour',
    examDate: '2026-12-22',
    customInstructions: '',
  };

  assert.ok(validateTestConfig(base)?.includes('at least 1'));
  assert.equal(validateTestConfig({ ...base, mcqCount: 5 }), null);
  assert.ok(validateTestConfig({ ...base, mcqCount: 5, schoolName: '   ' }));
});

test('filterSavedTests filters Drive records by class, subject, and query', () => {
  const files: SavedDriveFile[] = [
    {
      id: '1',
      name: 'Class9_Physics_Beaconhouse_2026-12-22.pdf',
      mimeType: 'application/pdf',
      meta: parseTestFilenameMeta('Class9_Physics_Beaconhouse_2026-12-22.pdf'),
    },
    {
      id: '2',
      name: 'Class10_Chemistry_CitySchool_2026-12-20.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      meta: parseTestFilenameMeta('Class10_Chemistry_CitySchool_2026-12-20.docx'),
    },
  ];

  assert.equal(
    filterSavedTests(files, { query: '', classFilter: 'Class9', subjectFilter: 'all' }).length,
    1
  );
  assert.equal(
    filterSavedTests(files, { query: 'city', classFilter: 'all', subjectFilter: 'all' })[0].id,
    '2'
  );
  assert.equal(suggestTimeAllowed({ mcqCount: 10, shortCount: 5, longCount: 3 }), '1 Hour 30 Minutes');
  assert.equal(formatFileSize(2048), '2.0 KB');
});

test('getClassProfile maps Playgroup/Nursery, Class 2, Class 10, and BS appropriately', () => {
  const allOptions = CLASS_LEVEL_GROUPS.flatMap((g) => g.options);
  assert.ok(allOptions.includes('Playgroup'));
  assert.ok(allOptions.includes('Nursery'));
  assert.ok(allOptions.includes('Class 2'));
  assert.ok(allOptions.includes('Class 10'));
  assert.ok(allOptions.some((opt) => opt.includes('BS')));

  const playgroup = getClassProfile('Playgroup');
  assert.equal(playgroup.tier, 'pre_school');
  assert.equal(playgroup.defaultDifficulty, 'Easy');
  assert.equal(playgroup.isEarlyChildhood, true);

  const nursery = getClassProfile('Nursery');
  assert.equal(nursery.tier, 'pre_school');

  const class2 = getClassProfile('Class 2');
  assert.equal(class2.tier, 'early_primary');
  assert.equal(class2.defaultDifficulty, 'Easy');

  const class10 = getClassProfile('Class 10');
  assert.equal(class10.tier, 'secondary');
  assert.equal(class10.isEarlyChildhood, false);

  const bs = getClassProfile('BS (1st–2nd Semester)');
  assert.equal(bs.tier, 'university');
  assert.equal(bs.isEarlyChildhood, false);
});

test('parseGeneratedTestJson preserves worksheetKind and visualHint for early-grade figure papers', () => {
  const cfg: TestConfig = {
    schoolName: 'Little Stars School',
    subjectName: 'English',
    className: 'Nursery',
    language: 'English',
    mcqCount: 0,
    mcqMarks: 1,
    mcqLength: 'Short',
    shortCount: 1,
    shortMarks: 2,
    shortLength: 'Short',
    longCount: 0,
    longMarks: 5,
    longLength: 'Short',
    difficulty: 'Easy',
    exportFormat: 'pdf',
    includeAnswerKey: true,
    timeAllowed: '30 Minutes',
    examDate: '2026-12-22',
    customInstructions: '',
  };

  const paper = parseGeneratedTestJson(
    JSON.stringify({
      questions: [
        {
          id: 'q1',
          type: 'short',
          question: 'Count the apples and write the number.',
          marks: 2,
          answer: '3',
          topic: 'Counting Objects',
          worksheetKind: 'count_draw',
          visualHint: 'Draw 3 simple apples here to count and color',
        },
      ],
    }),
    cfg
  );

  assert.equal(paper.questions[0].worksheetKind, 'count_draw');
  assert.equal(
    paper.questions[0].visualHint,
    'Draw 3 simple apples here to count and color'
  );
});

test('extractRequestedPageRange detects English and Roman Urdu page ranges', () => {
  assert.equal(extractRequestedPageRange('Read pages 5 to 12 only'), '5-12');
  assert.equal(extractRequestedPageRange('sirf page 10 se 15 tak read karo'), '10-15');
  assert.equal(extractRequestedPageRange('Use 3 se 7 page tak'), '3-7');
  assert.equal(extractRequestedPageRange('Check p. 14-8'), '8-14');
  assert.equal(extractRequestedPageRange('pages 6, 2, 4'), '2, 4, 6');
  assert.equal(extractRequestedPageRange('Only page 9 please'), '9');
  assert.equal(extractRequestedPageRange('Focus on photosynthesis'), null);
});

test('computeDashboardMetrics aggregates real Drive test counts cleanly', () => {
  const files: SavedDriveFile[] = [
    {
      id: '1',
      name: 'Class9_Physics_City_2026-12-20.pdf',
      mimeType: 'application/pdf',
      modifiedTime: '2026-12-20T10:00:00Z',
      meta: parseTestFilenameMeta('Class9_Physics_City_2026-12-20.pdf'),
    },
    {
      id: '2',
      name: 'Class9_Math_City_2026-12-22.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      modifiedTime: '2026-12-22T10:00:00Z',
      meta: parseTestFilenameMeta('Class9_Math_City_2026-12-22.docx'),
    },
    {
      id: '3',
      name: 'Class10_Physics_Beacon_2026-12-21.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      modifiedTime: '2026-12-21T10:00:00Z',
      meta: parseTestFilenameMeta('Class10_Physics_Beacon_2026-12-21.xlsx'),
    },
  ];
  const metrics = computeDashboardMetrics(files);
  assert.equal(metrics.totalTests, 3);
  assert.deepEqual(metrics.byFormat, { pdf: 1, docx: 1, xlsx: 1 });
  assert.equal(metrics.uniqueSubjects, 2);
  assert.equal(metrics.topClasses[0].label, 'Class9');
  assert.equal(metrics.topClasses[0].count, 2);
  assert.equal(metrics.recentTests[0].id, '2');
});


"use client";

import React, { useEffect, useMemo, useState } from 'react';
import {
  CASES,
  DECLENSION_ENDINGS,
  NUMBERS,
  type Case,
  type Declension,
  type Number as GrammaticalNumber,
} from '../types/declensions';

type Gender = 'Masc' | 'Fem' | 'Neut';

type PracticeOption = '1-2' | '3' | '4' | '5';

interface Column {
  id: string;
  label: string;
  shortLabel: string;
  number: GrammaticalNumber;
  gender: Gender;
}

interface ResponsiveColumn extends Column {
  columnIndex: number;
}

interface ColumnGroup {
  id: string;
  label: string;
  columns: ResponsiveColumn[];
}

interface CellDescriptor {
  columnIndex: number;
  rowIndex: number;
  case: Case;
  number: GrammaticalNumber;
  gender: Gender;
}

interface Answer {
  value: string;
}

type SessionStatus = 'idle' | 'in-progress' | 'finished';

const COLUMNS: Column[] = [
  { id: 'sing-masc', label: 'Sing. Masc.', shortLabel: 'S. M.', number: 'Singular', gender: 'Masc' },
  { id: 'sing-fem', label: 'Sing. Fem.', shortLabel: 'S. F.', number: 'Singular', gender: 'Fem' },
  { id: 'sing-neut', label: 'Sing. Neut.', shortLabel: 'S. N.', number: 'Singular', gender: 'Neut' },
  { id: 'pl-masc', label: 'Plur. Masc.', shortLabel: 'P. M.', number: 'Plural', gender: 'Masc' },
  { id: 'pl-fem', label: 'Plur. Fem.', shortLabel: 'P. F.', number: 'Plural', gender: 'Fem' },
  { id: 'pl-neut', label: 'Plur. Neut.', shortLabel: 'P. N.', number: 'Plural', gender: 'Neut' },
];

const RESPONSIVE_COLUMNS: ResponsiveColumn[] = COLUMNS.map((column, columnIndex) => ({
  ...column,
  columnIndex,
}));

const TOTAL_CELLS = CASES.length * COLUMNS.length; // 5 * 6 = 30
const SIX_COLUMN_BREAKPOINT = 920;
const THREE_COLUMN_BREAKPOINT = 660;
const TWO_COLUMN_BREAKPOINT = 420;

function buildCells(): CellDescriptor[] {
  const cells: CellDescriptor[] = [];
  COLUMNS.forEach((col, columnIndex) => {
    CASES.forEach((caseName, rowIndex) => {
      cells.push({
        columnIndex,
        rowIndex,
        case: caseName,
        number: col.number,
        gender: col.gender,
      });
    });
  });
  return cells;
}

const CELLS = buildCells();

function resolveDeclensionForOption(
  option: PracticeOption,
  gender: Gender
): Declension {
  if (option === '1-2') {
    return gender === 'Fem' ? 1 : 2;
  }
  return Number(option) as Declension; // '3' | '4' | '5'
}

function getCorrectEnding(
  cell: CellDescriptor,
  option: PracticeOption
): string {
  const declension = resolveDeclensionForOption(option, cell.gender);

  // 2nd declension neuter (e.g. bellum) differs from masculine in Nom/Acc plural and Nom sg.
  if (declension === 2 && cell.gender === 'Neut') {
    if (cell.case === 'Nom' && cell.number === 'Singular') return 'um';
    if (cell.case === 'Nom' && cell.number === 'Plural') return 'a';
    if (cell.case === 'Acc' && cell.number === 'Plural') return 'a';
  }

  const endings = DECLENSION_ENDINGS[declension];
  const form = endings[cell.case][cell.number];
  return form;
}

function normalizeForComparison(value: string): string {
  return value.trim().toLowerCase();
}

function answersMatch(expected: string, input: string): boolean {
  const normalizedExpected = normalizeForComparison(expected);
  const normalizedInput = normalizeForComparison(input);

  // Special handling: accept "-" for 3rd declension nominative singular,
  // which is stored as an em dash in the data.
  const isThirdNomSingDash =
    normalizedExpected === '—' || normalizedExpected === '-';
  if (isThirdNomSingDash) {
    return normalizedInput === '-' || normalizedInput === '—';
  }

  return normalizedExpected === normalizedInput;
}

function assignOptionsForCells(
  selected: PracticeOption[]
): PracticeOption[] {
  if (selected.length === 0) {
    return [];
  }
  const baseCount = Math.floor(TOTAL_CELLS / selected.length);
  const remainder = TOTAL_CELLS % selected.length;

  const pool: PracticeOption[] = [];

  selected.forEach((opt, index) => {
    const count = baseCount + (index < remainder ? 1 : 0);
    for (let i = 0; i < count; i++) {
      pool.push(opt);
    }
  });

  // Fisher–Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool;
}

function applyMacrons(value: string): string {
  return value
    .replace(/aa/g, 'ā')
    .replace(/ee/g, 'ē')
    .replace(/ii/g, 'ī')
    .replace(/oo/g, 'ō')
    .replace(/uu/g, 'ū')
    .replace(/AA/g, 'Ā')
    .replace(/EE/g, 'Ē')
    .replace(/II/g, 'Ī')
    .replace(/OO/g, 'Ō')
    .replace(/UU/g, 'Ū');
}

function buildColumnGroups(columnsPerTable: number): ColumnGroup[] {
  if (columnsPerTable >= 6) {
    return [
      {
        id: 'all',
        label: 'All Endings',
        columns: RESPONSIVE_COLUMNS,
      },
    ];
  }

  if (columnsPerTable === 3) {
    return [
      {
        id: 'singular',
        label: 'Singular',
        columns: RESPONSIVE_COLUMNS.slice(0, 3),
      },
      {
        id: 'plural',
        label: 'Plural',
        columns: RESPONSIVE_COLUMNS.slice(3, 6),
      },
    ];
  }

  if (columnsPerTable === 2) {
    return [
      {
        id: 'masculine',
        label: 'Masculine',
        columns: [RESPONSIVE_COLUMNS[0], RESPONSIVE_COLUMNS[3]],
      },
      {
        id: 'feminine',
        label: 'Feminine',
        columns: [RESPONSIVE_COLUMNS[1], RESPONSIVE_COLUMNS[4]],
      },
      {
        id: 'neuter',
        label: 'Neuter',
        columns: [RESPONSIVE_COLUMNS[2], RESPONSIVE_COLUMNS[5]],
      },
    ];
  }

  return RESPONSIVE_COLUMNS.map((column) => ({
    id: column.id,
    label: column.label,
    columns: [column],
  }));
}

export default function Page() {
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('idle');
  const [selectedOptions, setSelectedOptions] = useState<PracticeOption[]>([]);
  const [assignedOptions, setAssignedOptions] = useState<PracticeOption[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answers, setAnswers] = useState<(Answer | null)[]>(
    () => Array(TOTAL_CELLS).fill(null)
  );
  const [currentInput, setCurrentInput] = useState('');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(1024);

  const hasSelection = selectedOptions.length > 0;
  const columnsPerTable =
    viewportWidth < TWO_COLUMN_BREAKPOINT
      ? 1
      : viewportWidth < THREE_COLUMN_BREAKPOINT
        ? 2
        : viewportWidth < SIX_COLUMN_BREAKPOINT
          ? 3
          : 6;
  const columnGroups = useMemo(
    () => buildColumnGroups(columnsPerTable),
    [columnsPerTable]
  );
  const showGroupLabels = columnGroups.length > 1;
  const useShortColumnLabels = columnsPerTable === 3;
  const isPhone = viewportWidth < 560;

  const elapsedMs = useMemo(() => {
    if (startTime == null) return null;
    if (sessionStatus === 'in-progress' && now != null) {
      return now - startTime;
    }
    if (endTime == null) return null;
    return endTime - startTime;
  }, [startTime, endTime, now, sessionStatus]);

  useEffect(() => {
    if (sessionStatus !== 'in-progress') {
      return;
    }
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 250);
    return () => {
      window.clearInterval(id);
    };
  }, [sessionStatus]);

  useEffect(() => {
    const updateViewportWidth = () => {
      setViewportWidth(window.innerWidth);
    };

    updateViewportWidth();
    window.addEventListener('resize', updateViewportWidth);

    return () => {
      window.removeEventListener('resize', updateViewportWidth);
    };
  }, []);

  const toggleOption = (option: PracticeOption) => {
    if (sessionStatus === 'in-progress') return;
    setSelectedOptions((prev) =>
      prev.includes(option)
        ? prev.filter((o) => o !== option)
        : [...prev, option]
    );
  };

  const handleStart = () => {
    if (!hasSelection) return;
    const assigned = assignOptionsForCells(selectedOptions);
    setAssignedOptions(assigned);
    setSessionStatus('in-progress');
    setActiveIndex(0);
    setAnswers(Array(TOTAL_CELLS).fill(null));
    setCurrentInput('');
    setStartTime(Date.now());
    setEndTime(null);
    setNow(Date.now());
  };

  const handleSubmitAnswer = () => {
    if (sessionStatus !== 'in-progress') return;
    if (activeIndex >= TOTAL_CELLS) return;
    if (!currentInput.trim()) return;

    setAnswers((prev) => {
      if (prev[activeIndex] != null) {
        return prev;
      }
      const next = [...prev];
      next[activeIndex] = { value: currentInput };
      return next;
    });

    const nextIndex = activeIndex + 1;
    if (nextIndex >= TOTAL_CELLS) {
      setSessionStatus('finished');
      setEndTime(Date.now());
    }
    setActiveIndex(nextIndex);
    setCurrentInput('');
  };

  const handleReset = () => {
    setSessionStatus('idle');
    setSelectedOptions([]);
    setActiveIndex(0);
    setAnswers(Array(TOTAL_CELLS).fill(null));
    setCurrentInput('');
    setAssignedOptions([]);
    setStartTime(null);
    setEndTime(null);
    setNow(null);
  };

  const mistakes = useMemo(() => {
    if (sessionStatus !== 'finished' || assignedOptions.length !== TOTAL_CELLS) {
      return [];
    }
    const list: {
      index: number;
      cell: CellDescriptor;
      option: PracticeOption;
      userValue: string;
      correctValue: string;
    }[] = [];

    for (let i = 0; i < TOTAL_CELLS; i++) {
      const answer = answers[i];
      const option = assignedOptions[i];
      const cell = CELLS[i];
      const correct = getCorrectEnding(cell, option);
      const userValue = answer?.value ?? '';
      if (!answersMatch(correct, userValue)) {
        list.push({
          index: i,
          cell,
          option,
          userValue,
          correctValue: correct,
        });
      }
    }

    return list;
  }, [answers, assignedOptions, sessionStatus]);

  const answeredCount = answers.filter((a) => a != null).length;

  const activeCell =
    activeIndex >= 0 && activeIndex < TOTAL_CELLS ? CELLS[activeIndex] : null;

  const formatTimer = (ms: number | null) => {
    if (ms == null || ms < 0) return '00:00';
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const timerDisplay =
    sessionStatus === 'idle'
      ? '00:00'
      : formatTimer(elapsedMs ?? 0);

  return (
    <main
      style={{
        padding: isPhone ? '1rem 0.75rem 1.5rem' : '2rem',
        fontFamily: 'system-ui, sans-serif',
        maxWidth: '1400px',
        margin: '0 auto',
      }}
    >
      <h1 style={{ fontSize: isPhone ? '1.7rem' : '2rem', marginBottom: '0.5rem' }}>Latin Charts</h1>
      <p style={{ marginBottom: '1rem', fontSize: isPhone ? '0.95rem' : '1rem' }}>
        Practice noun endings across declensions with a responsive chart.
      </p>

      <section style={{ marginBottom: '1.5rem', display: 'flex', gap: isPhone ? '0.6rem' : '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onClick={handleStart}
          disabled={!hasSelection || sessionStatus === 'in-progress'}
          style={{
            padding: isPhone ? '0.55rem 0.9rem' : '0.5rem 1rem',
            borderRadius: '0.4rem',
            border: 'none',
            background:
              hasSelection && sessionStatus !== 'in-progress'
                ? '#16a34a'
                : '#9ca3af',
            color: '#fff',
            fontWeight: 600,
            fontSize: isPhone ? '0.95rem' : '1rem',
            cursor:
              hasSelection && sessionStatus !== 'in-progress'
                ? 'pointer'
                : 'not-allowed',
          }}
        >
          Start
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={
            sessionStatus === 'idle' &&
            !hasSelection
          }
          style={{
            padding: isPhone ? '0.55rem 0.9rem' : '0.5rem 1rem',
            borderRadius: '0.4rem',
            border: 'none',
            background:
              sessionStatus === 'idle' && !hasSelection
                ? '#fca5a5'
                : '#dc2626',
            color: '#fff',
            fontWeight: 600,
            fontSize: isPhone ? '0.95rem' : '1rem',
            cursor:
              sessionStatus === 'idle' && !hasSelection
                ? 'not-allowed'
                : 'pointer',
            opacity: sessionStatus === 'idle' && !hasSelection ? 0.55 : 1,
          }}
        >
          Reset
        </button>
        <div
          style={{
            alignSelf: 'center',
            fontSize: isPhone ? '0.9rem' : '0.95rem',
            color: '#4b5563',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
            {timerDisplay}
          </span>
          {sessionStatus === 'in-progress' && (
            <span>• Answering {answeredCount} / {TOTAL_CELLS}</span>
          )}
          {sessionStatus === 'finished' && (
            <span>
              • Finished • Mistakes: {mistakes.length}
            </span>
          )}
        </div>
      </section>

      <section style={{ marginBottom: '0.35rem' }}>
        <div style={{ marginBottom: '0.35rem', fontWeight: 600, fontSize: isPhone ? '0.85rem' : '0.9rem' }}>
          Declensions
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'stretch',
            gap: '0.35rem',
            width: '100%',
          }}
        >
          {(
            [
              { opt: '1-2' as PracticeOption, label: '1st–2nd' },
              { opt: '3' as PracticeOption, label: '3rd' },
              { opt: '4' as PracticeOption, label: '4th' },
              { opt: '5' as PracticeOption, label: '5th' },
            ] as const
          ).map(({ opt, label }) => {
            const checked = selectedOptions.includes(opt);
            const disabled = sessionStatus === 'in-progress';
            return (
              <label
                key={opt}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: isPhone ? '0.3rem 0.5rem' : '0.35rem 0.6rem',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  background: checked ? '#eff6ff' : '#ffffff',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.6 : 1,
                  userSelect: 'none',
                  lineHeight: 1.2,
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggleOption(opt)}
                  style={{
                    width: '1.05rem',
                    height: '1.05rem',
                    flexShrink: 0,
                    margin: 0,
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    accentColor: '#2563eb',
                  }}
                />
                <span style={{ fontWeight: 500, color: '#1e293b', fontSize: isPhone ? '0.85rem' : '0.95rem', whiteSpace: 'nowrap' }}>
                  {label}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {columnGroups.map((group) => {
            const caseColumnWidth = isPhone ? '5ch' : '6ch';

            return (
              <div key={group.id}>
                {showGroupLabels && (
                  <div
                    style={{
                      marginBottom: '0.4rem',
                      fontSize: isPhone ? '0.84rem' : '0.9rem',
                      fontWeight: 700,
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                    }}
                  >
                    {group.label}
                  </div>
                )}
                <table
                  style={{
                    borderCollapse: 'collapse',
                    width: '100%',
                    border: '1px solid #ccc',
                    tableLayout: 'fixed',
                    fontSize: isPhone ? '0.88rem' : '1rem',
                  }}
                >
                  <colgroup>
                    <col style={{ width: caseColumnWidth }} />
                    {group.columns.map((col) => (
                      <col
                        key={`${group.id}-${col.id}`}
                        style={{
                          width: `calc((100% - ${caseColumnWidth}) / ${group.columns.length})`,
                        }}
                      />
                    ))}
                  </colgroup>
                  <thead>
                    <tr>
                      <th
                        style={{
                          border: '1px solid #ccc',
                          padding: isPhone ? '0.35rem 0.25rem' : '0.5rem',
                          background: '#f5f5f5',
                          textAlign: 'left',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Case
                      </th>
                      {group.columns.map((col) => (
                        <th
                          key={col.id}
                          style={{
                            border: '1px solid #ccc',
                            padding: isPhone ? '0.35rem 0.25rem' : '0.5rem',
                            background: '#f5f5f5',
                            textAlign: 'center',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {useShortColumnLabels ? col.shortLabel : col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {CASES.map((caseName, rowIndex) => (
                      <tr key={`${group.id}-${caseName}`}>
                        <td
                          style={{
                            border: '1px solid #ccc',
                            padding: isPhone ? '0.35rem 0.25rem' : '0.5rem',
                            fontWeight: 600,
                            background: '#f9fafb',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {caseName}
                        </td>
                        {group.columns.map((col) => {
                          const cellIndex = col.columnIndex * CASES.length + rowIndex;
                          const isActive =
                            sessionStatus === 'in-progress' && cellIndex === activeIndex;
                          const answer = answers[cellIndex];
                          const hasAnswer = !!answer;
                          const option = assignedOptions[cellIndex];
                          const cell = CELLS[cellIndex];
                          const correctValue =
                            option && cell ? getCorrectEnding(cell, option) : '';
                          const isFinished = sessionStatus === 'finished';
                          const isCorrect =
                            isFinished &&
                            hasAnswer &&
                            answersMatch(correctValue, answer!.value);
                          const showInlineInput =
                            sessionStatus === 'in-progress' && isActive && !hasAnswer;

                          let background: string | undefined;
                          if (isFinished) {
                            background = isCorrect ? '#dcfce7' : '#fee2e2';
                          } else if (isActive) {
                            background = '#dbeafe';
                          }

                          return (
                            <td
                              key={col.id}
                              style={{
                                border: '1px solid #ccc',
                                padding: isPhone ? '0.3rem 0.2rem' : '0.4rem 0.35rem',
                                textAlign: 'center',
                                background,
                                verticalAlign: 'top',
                              }}
                            >
                              <div
                                style={{
                                  minHeight: '1.25rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: isPhone ? '0.15rem' : '0.25rem',
                                  fontWeight: hasAnswer ? 600 : 400,
                                }}
                              >
                                {isFinished && hasAnswer && (
                                  <span
                                    aria-hidden="true"
                                    style={{
                                      fontSize: '0.9rem',
                                    }}
                                  >
                                    {isCorrect ? '✓' : '✗'}
                                  </span>
                                )}
                                {showInlineInput ? (
                                  <input
                                    type="text"
                                    value={currentInput}
                                    autoFocus
                                    onChange={(e) => setCurrentInput(applyMacrons(e.target.value))}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSubmitAnswer();
                                      }
                                    }}
                                    style={{
                                      width: '100%',
                                      minWidth: 0,
                                      padding: isPhone ? '0.2rem 0.25rem' : '0.25rem 0.35rem',
                                      borderRadius: '0.3rem',
                                      border: '1px solid #60a5fa',
                                      outline: 'none',
                                      fontSize: isPhone ? '0.85rem' : '1rem',
                                    }}
                                  />
                                ) : (
                                  <span>{answer?.value ?? ''}</span>
                                )}
                              </div>
                              {isFinished && (
                                <div
                                  style={{
                                    marginTop: '0.25rem',
                                    padding: '0.15rem 0.25rem',
                                    borderRadius: '0.25rem',
                                    backgroundColor: '#f9fafb',
                                    border: '1px solid #e5e7eb',
                                    fontSize: isPhone ? '0.68rem' : '0.75rem',
                                    color: '#4b5563',
                                  }}
                                >
                                  Correct: {correctValue || '—'}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      </section>

      <section style={{ marginBottom: '1.5rem' }}>
        <div style={{ marginBottom: '0.5rem', fontWeight: 600, fontSize: isPhone ? '0.92rem' : '1rem' }}>
          {sessionStatus === 'idle' && 'Press Start to begin a practice round.'}
          {sessionStatus === 'in-progress' && activeCell && (
            <>
              Answering: {activeCell.case} – {activeCell.number}{' '}
              {activeCell.gender} (
              {assignedOptions[activeIndex] === '1-2'
                ? `1st–2nd`
                : `${assignedOptions[activeIndex]}th`}{' '}
              declension) • Type in the highlighted box and press Enter.
            </>
          )}
          {sessionStatus === 'finished' && 'Practice complete. Green cells are correct; red cells are incorrect.'}
        </div>
      </section>

      {/* Per-cell feedback is now shown directly in the main table after finishing. */}
    </main>
  );
}



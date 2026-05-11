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
  number: GrammaticalNumber;
  gender: Gender;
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
  { id: 'sing-masc', label: 'Sing. Masc.', number: 'Singular', gender: 'Masc' },
  { id: 'sing-fem', label: 'Sing. Fem.', number: 'Singular', gender: 'Fem' },
  { id: 'sing-neut', label: 'Sing. Neut.', number: 'Singular', gender: 'Neut' },
  { id: 'pl-masc', label: 'Plur. Masc.', number: 'Plural', gender: 'Masc' },
  { id: 'pl-fem', label: 'Plur. Fem.', number: 'Plural', gender: 'Fem' },
  { id: 'pl-neut', label: 'Plur. Neut.', number: 'Plural', gender: 'Neut' },
];

const TOTAL_CELLS = CASES.length * COLUMNS.length; // 5 * 6 = 30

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

  const hasSelection = selectedOptions.length > 0;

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
    <main style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>Latin Charts</h1>
      <p style={{ marginBottom: '1rem' }}>
        Practice noun endings across declensions with a 5×6 table.
      </p>

      <section style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onClick={handleStart}
          disabled={!hasSelection || sessionStatus === 'in-progress'}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '0.4rem',
            border: 'none',
            background:
              hasSelection && sessionStatus !== 'in-progress'
                ? '#16a34a'
                : '#9ca3af',
            color: '#fff',
            fontWeight: 600,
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
            padding: '0.5rem 1rem',
            borderRadius: '0.4rem',
            border: 'none',
            background:
              sessionStatus === 'idle' && !hasSelection
                ? '#fca5a5'
                : '#dc2626',
            color: '#fff',
            fontWeight: 600,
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
            fontSize: '0.95rem',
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
        <div style={{ marginBottom: '0.35rem', fontWeight: 600, fontSize: '0.9rem' }}>
          Declensions
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'stretch',
            gap: '0.35rem',
            maxWidth: '820px',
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
                  padding: '0.35rem 0.6rem',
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
                <span style={{ fontWeight: 500, color: '#1e293b', fontSize: '0.95rem', whiteSpace: 'nowrap' }}>
                  {label}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section style={{ marginBottom: '1.5rem' }}>
        <table
          style={{
            borderCollapse: 'collapse',
            width: '100%',
            maxWidth: '820px',
            border: '1px solid #ccc',
            tableLayout: 'fixed',
          }}
        >
          <colgroup>
            {/* Size Case column to its text; keep 6 answer columns equal. */}
            <col style={{ width: '6ch' }} />
            <col style={{ width: 'calc((100% - 6ch) / 6)' }} />
            <col style={{ width: 'calc((100% - 6ch) / 6)' }} />
            <col style={{ width: 'calc((100% - 6ch) / 6)' }} />
            <col style={{ width: 'calc((100% - 6ch) / 6)' }} />
            <col style={{ width: 'calc((100% - 6ch) / 6)' }} />
            <col style={{ width: 'calc((100% - 6ch) / 6)' }} />
          </colgroup>
          <thead>
            <tr>
              <th
                style={{
                  border: '1px solid #ccc',
                  padding: '0.5rem',
                  background: '#f5f5f5',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                Case
              </th>
              {COLUMNS.map((col) => (
                <th
                  key={col.id}
                  style={{
                    border: '1px solid #ccc',
                    padding: '0.5rem',
                    background: '#f5f5f5',
                    textAlign: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CASES.map((caseName, rowIndex) => (
              <tr key={caseName}>
                <td
                  style={{
                    border: '1px solid #ccc',
                    padding: '0.5rem',
                    fontWeight: 600,
                    background: '#f9fafb',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {caseName}
                </td>
                {COLUMNS.map((col, columnIndex) => {
                  const cellIndex = columnIndex * CASES.length + rowIndex;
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
                        padding: '0.4rem 0.35rem',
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
                          gap: '0.25rem',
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
                              padding: '0.25rem 0.35rem',
                              borderRadius: '0.3rem',
                              border: '1px solid #60a5fa',
                              outline: 'none',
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
                            fontSize: '0.75rem',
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
      </section>

      <section style={{ marginBottom: '1.5rem' }}>
        <div style={{ marginBottom: '0.5rem', fontWeight: 600 }}>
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



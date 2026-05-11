"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';

type SavedText = {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

type LookupInflection = {
  pos?: string;
  declension?: number;
  conjugation?: number;
  case?: string;
  number?: number;
  gender?: string;
  tense?: string;
  mood?: string;
  voice?: string;
  person?: number;
};

type LookupTranslation = {
  forms?: string[];
  definitions?: string[];
  inflections?: LookupInflection[];
};

type LookupPayload = {
  word?: string;
  data?: {
    translations?: LookupTranslation[];
  };
  error?: string;
};

const STORAGE_KEY = 'latin-reader-texts-v1';
const LOOKUP_CACHE_MAX = 500;

class LruCache<T> {
  private maxSize: number;
  private values = new Map<string, T>();

  constructor(maxSize: number) {
    this.maxSize = maxSize;
  }

  get(key: string): T | undefined {
    const existing = this.values.get(key);
    if (existing === undefined) {
      return undefined;
    }
    this.values.delete(key);
    this.values.set(key, existing);
    return existing;
  }

  set(key: string, value: T) {
    if (this.values.has(key)) {
      this.values.delete(key);
    }
    this.values.set(key, value);

    while (this.values.size > this.maxSize) {
      const oldestKey = this.values.keys().next().value;
      if (!oldestKey) {
        break;
      }
      this.values.delete(oldestKey);
    }
  }
}

function splitIntoParagraphs(content: string): string[] {
  return content
    .split(/\r?\n\s*\r?\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function tokenizeParagraph(paragraph: string): string[] {
  return paragraph.split(/(\s+)/).filter((part) => part.length > 0);
}

function normalizeLookupWord(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/, '')
    .replace(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+$/g, '');
}

function isWordToken(token: string): boolean {
  return normalizeLookupWord(token).length > 0;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString();
}

function formatInflection(inflection: LookupInflection): string {
  const pieces = [
    inflection.pos,
    inflection.case,
    inflection.number === 1 ? 'singular' : inflection.number === 2 ? 'plural' : undefined,
    inflection.gender,
    inflection.tense,
    inflection.mood,
    inflection.voice,
    inflection.person != null ? `${inflection.person} person` : undefined,
    inflection.declension != null ? `${inflection.declension} decl.` : undefined,
    inflection.conjugation != null ? `${inflection.conjugation} conj.` : undefined,
  ];

  return pieces.filter(Boolean).join(' • ');
}

export default function ReaderPage() {
  const lookupCacheRef = useRef(new LruCache<LookupPayload>(LOOKUP_CACHE_MAX));
  const [texts, setTexts] = useState<SavedText[]>([]);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [editorMode, setEditorMode] = useState<'create' | 'edit'>('create');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [formError, setFormError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [textPendingDelete, setTextPendingDelete] = useState<SavedText | null>(null);
  const [lookupWord, setLookupWord] = useState('');
  const [lookupState, setLookupState] = useState<{
    loading: boolean;
    error: string;
    result: LookupPayload | null;
  }>({
    loading: false,
    error: '',
    result: null,
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setIsHydrated(true);
        return;
      }
      const parsed = JSON.parse(raw) as SavedText[];
      if (Array.isArray(parsed)) {
        setTexts(parsed);
        if (parsed.length > 0) {
          setSelectedTextId(parsed[0].id);
        }
      }
    } catch {
      // Fall back to an empty library if saved data cannot be read.
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(texts));
  }, [texts, isHydrated]);

  useEffect(() => {
    if (!selectedTextId && texts.length > 0) {
      setSelectedTextId(texts[0].id);
      return;
    }

    if (selectedTextId && !texts.some((text) => text.id === selectedTextId)) {
      setSelectedTextId(texts[0]?.id ?? null);
    }
  }, [selectedTextId, texts]);

  const selectedText = useMemo(
    () => texts.find((text) => text.id === selectedTextId) ?? null,
    [selectedTextId, texts]
  );

  const selectedParagraphs = useMemo(
    () => splitIntoParagraphs(selectedText?.content ?? ''),
    [selectedText]
  );

  const resetForm = () => {
    setDraftTitle('');
    setDraftContent('');
    setFormError('');
    setEditorMode('create');
  };

  const handleSave = () => {
    const title = draftTitle.trim();
    const content = draftContent.trim();

    if (!title) {
      setFormError('Please enter a title for this text.');
      return;
    }

    if (!content) {
      setFormError('Please paste some Latin text before saving.');
      return;
    }

    const timestamp = Date.now();

    if (editorMode === 'edit' && selectedText) {
      setTexts((prev) =>
        prev.map((text) =>
          text.id === selectedText.id
            ? { ...text, title, content, updatedAt: timestamp }
            : text
        )
      );
      setFormError('');
      return;
    }

    const newText: SavedText = {
      id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      content,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    setTexts((prev) => [newText, ...prev]);
    setSelectedTextId(newText.id);
    resetForm();
  };

  const startEditing = (text: SavedText) => {
    setSelectedTextId(text.id);
    setDraftTitle(text.title);
    setDraftContent(text.content);
    setFormError('');
    setEditorMode('edit');
    setDrawerOpen(true);
  };

  const requestDelete = (text: SavedText) => {
    setTextPendingDelete(text);
  };

  const cancelDelete = () => {
    setTextPendingDelete(null);
  };

  const confirmDelete = () => {
    const text = textPendingDelete;
    if (!text) {
      return;
    }
    setTextPendingDelete(null);
    setTexts((prev) => prev.filter((entry) => entry.id !== text.id));

    if (selectedTextId === text.id) {
      setModalOpen(false);
      resetForm();
    }
  };

  const handleLookup = async (token: string) => {
    const normalizedWord = normalizeLookupWord(token);
    if (!normalizedWord) {
      return;
    }

    setLookupWord(normalizedWord);
    setModalOpen(true);

    const cached = lookupCacheRef.current.get(normalizedWord);
    if (cached) {
      setLookupState({
        loading: false,
        error: cached.error ?? '',
        result: cached,
      });
      return;
    }

    setLookupState({
      loading: true,
      error: '',
      result: null,
    });

    try {
      const response = await fetch(
        `/api/latin-lookup?word=${encodeURIComponent(normalizedWord)}`
      );
      const data = (await response.json()) as LookupPayload;

      const payload: LookupPayload = response.ok
        ? data
        : {
            word: normalizedWord,
            error: data.error ?? 'No definition found.',
          };

      lookupCacheRef.current.set(normalizedWord, payload);
      setLookupState({
        loading: false,
        error: payload.error ?? '',
        result: payload,
      });
    } catch {
      setLookupState({
        loading: false,
        error: 'Unable to reach the dictionary service right now.',
        result: null,
      });
    }
  };

  return (
    <main style={{ width: '100%', minHeight: 'calc(100vh - 73px)', padding: '1.25rem 1.5rem 2rem 5.25rem' }}>
      <section
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '1rem 1.25rem',
          marginBottom: '1rem',
          display: 'flex',
          justifyContent: 'flex-start',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.7rem', margin: 0 }}>Latin Reader</h1>
          <p style={{ margin: '0.25rem 0 0', color: '#475569' }}>
            Click words to open a Latin definition modal.
          </p>
        </div>
      </section>

      <section
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '1.25rem',
          minHeight: 'calc(100vh - 230px)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>
              {selectedText?.title ?? 'No text selected'}
            </div>
            <div style={{ marginTop: '0.25rem', color: '#64748b' }}>
              {selectedText ? `${selectedParagraphs.length} paragraphs` : 'Open Manage Texts to add or choose a passage.'}
            </div>
          </div>
          {selectedText && (
            <button
              type="button"
              onClick={() => startEditing(selectedText)}
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '10px',
                background: '#ffffff',
                padding: '0.65rem 0.95rem',
                fontWeight: 600,
                cursor: 'pointer',
                alignSelf: 'start',
              }}
            >
              Edit This Text
            </button>
          )}
        </div>

        {!selectedText && (
          <div
            style={{
              marginTop: '1rem',
              border: '1px dashed #cbd5e1',
              borderRadius: '12px',
              padding: '1rem',
              color: '#64748b',
              background: '#f8fafc',
            }}
          >
            Your active passage will appear here once you create or select a text.
          </div>
        )}

        {selectedText && (
          <div style={{ marginTop: '1.25rem', display: 'grid', gap: '1rem' }}>
            {selectedParagraphs.map((paragraph, paragraphIndex) => (
              <article
                key={`${selectedText.id}-${paragraphIndex}`}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '1rem',
                  background: '#f8fafc',
                }}
              >
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    letterSpacing: '0.03em',
                    textTransform: 'uppercase',
                    color: '#475569',
                    marginBottom: '0.6rem',
                  }}
                >
                  Paragraph {paragraphIndex + 1}
                </div>
                <p
                  style={{
                    margin: 0,
                    fontFamily: 'Georgia, serif',
                    fontSize: '1.1rem',
                    lineHeight: 1.9,
                  }}
                >
                  {tokenizeParagraph(paragraph).map((token, tokenIndex) => {
                    if (/^\s+$/.test(token)) {
                      return <React.Fragment key={tokenIndex}>{token}</React.Fragment>;
                    }

                    if (!isWordToken(token)) {
                      return <React.Fragment key={tokenIndex}>{token}</React.Fragment>;
                    }

                    return (
                      <button
                        key={tokenIndex}
                        type="button"
                        onClick={() => handleLookup(token)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 0,
                          margin: 0,
                          color: '#1d4ed8',
                          cursor: 'pointer',
                          font: 'inherit',
                        }}
                      >
                        {token}
                      </button>
                    );
                  })}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {drawerOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.22)',
            zIndex: 55,
          }}
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: '84px',
              left: '0',
              width: 'min(560px, calc(100vw - 1rem))',
              height: 'calc(100vh - 100px)',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderTopLeftRadius: '0px',
              borderTopRightRadius: '14px',
              borderBottomLeftRadius: '14px',
              borderBottomRightRadius: '14px',
              boxShadow: '0 16px 48px rgba(15, 23, 42, 0.22)',
              padding: '1rem',
              overflowY: 'auto',
            }}
          >
            <div style={{ marginBottom: '1rem' }}>
              <div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>Manage Texts</div>
                <div style={{ color: '#64748b', fontSize: '0.9rem' }}>{texts.length} saved</div>
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '0.9rem',
                marginBottom: '1rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <div style={{ fontWeight: 700 }}>{editorMode === 'edit' ? 'Edit Text' : 'Add Text'}</div>
                <button
                  type="button"
                  onClick={resetForm}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    background: '#dbeafe',
                    color: '#1d4ed8',
                    padding: '0.3rem 0.7rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  New
                </button>
              </div>
              <div style={{ display: 'grid', gap: '0.7rem' }}>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Title"
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.65rem 0.75rem',
                    fontSize: '0.95rem',
                  }}
                />
                <textarea
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder={'Paste Latin text here.\n\nBlank lines separate paragraphs.'}
                  rows={9}
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '0.75rem',
                    fontSize: '0.95rem',
                    resize: 'vertical',
                    fontFamily: 'Georgia, serif',
                    lineHeight: 1.55,
                  }}
                />
                {formError && (
                  <div style={{ borderRadius: '10px', background: '#fee2e2', color: '#991b1b', padding: '0.65rem 0.75rem' }}>
                    {formError}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleSave}
                    style={{
                      border: 'none',
                      borderRadius: '10px',
                      background: '#16a34a',
                      color: '#ffffff',
                      padding: '0.6rem 0.85rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {editorMode === 'edit' ? 'Save Changes' : 'Save Text'}
                  </button>
                  {editorMode === 'edit' && (
                    <button
                      type="button"
                      onClick={resetForm}
                      style={{
                        border: '1px solid #cbd5e1',
                        borderRadius: '10px',
                        background: '#ffffff',
                        padding: '0.6rem 0.85rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '0.7rem' }}>
              {texts.map((text) => {
                const isSelected = text.id === selectedTextId;
                return (
                  <div
                    key={text.id}
                    style={{
                      border: isSelected ? '1px solid #60a5fa' : '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '0.8rem',
                      background: isSelected ? '#eff6ff' : '#ffffff',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTextId(text.id);
                        setDrawerOpen(false);
                      }}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        border: 'none',
                        background: 'transparent',
                        padding: 0,
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{text.title}</div>
                      <div style={{ marginTop: '0.2rem', fontSize: '0.8rem', color: '#64748b' }}>
                        Updated {formatDate(text.updatedAt)}
                      </div>
                    </button>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem' }}>
                      <button
                        type="button"
                        onClick={() => startEditing(text)}
                        style={{
                          border: '1px solid #cbd5e1',
                          borderRadius: '8px',
                          background: '#ffffff',
                          padding: '0.35rem 0.7rem',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(text)}
                        style={{
                          border: 'none',
                          borderRadius: '8px',
                          background: '#dc2626',
                          color: '#ffffff',
                          padding: '0.35rem 0.7rem',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}

              {isHydrated && texts.length === 0 && (
                <div
                  style={{
                    border: '1px dashed #cbd5e1',
                    borderRadius: '12px',
                    padding: '1rem',
                    color: '#64748b',
                    background: '#f8fafc',
                  }}
                >
                  No texts saved yet. Add a title, paste a Latin passage, and save it.
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <button
        type="button"
        onClick={() => setDrawerOpen((prev) => !prev)}
        style={{
          position: 'fixed',
          top: '84px',
          left: drawerOpen ? 'calc(min(560px, calc(100vw - 1rem)) - 1px)' : '0',
          border: '1px solid #cbd5e1',
          borderLeft: 'none',
          borderRight: drawerOpen ? 'none' : '1px solid #cbd5e1',
          borderTopRightRadius: '12px',
          borderBottomRightRadius: '12px',
          borderTopLeftRadius: '0',
          borderBottomLeftRadius: '0',
          background: '#ffffff',
          color: '#0f172a',
          width: '64px',
          height: '64px',
          fontWeight: 700,
          cursor: 'pointer',
          zIndex: 70,
          boxShadow: 'none',
          letterSpacing: '0.02em',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-label={drawerOpen ? 'Close text drawer' : 'Open text drawer'}
      >
        <span style={{ transform: 'rotate(90deg)', display: 'inline-block', whiteSpace: 'nowrap' }}>
          {drawerOpen ? 'Close' : 'Texts'}
        </span>
      </button>

      {textPendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 60,
          }}
          onClick={cancelDelete}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(420px, 100%)',
              background: '#ffffff',
              borderRadius: '16px',
              padding: '1.25rem',
              boxShadow: '0 25px 70px rgba(15, 23, 42, 0.28)',
            }}
          >
            <h2 id="delete-dialog-title" style={{ margin: '0 0 0.5rem', fontSize: '1.2rem' }}>
              Delete this text?
            </h2>
            <p style={{ margin: '0 0 1.25rem', color: '#475569', lineHeight: 1.5 }}>
              This will permanently remove{' '}
              <strong style={{ color: '#0f172a' }}>{textPendingDelete.title}</strong> from your
              library. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={cancelDelete}
                style={{
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  background: '#ffffff',
                  padding: '0.6rem 1rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                style={{
                  border: 'none',
                  borderRadius: '10px',
                  background: '#dc2626',
                  color: '#ffffff',
                  padding: '0.6rem 1rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 50,
          }}
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(720px, 100%)',
              maxHeight: '85vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: '18px',
              padding: '1.25rem',
              boxShadow: '0 25px 70px rgba(15, 23, 42, 0.28)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: '1rem',
                alignItems: 'start',
                marginBottom: '1rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.85rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                  Latin Lookup
                </div>
                <h2 style={{ margin: '0.2rem 0 0', fontSize: '1.6rem' }}>{lookupWord}</h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  background: '#ffffff',
                  padding: '0.45rem 0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>

            {lookupState.loading && <div>Loading definition...</div>}

            {!lookupState.loading && lookupState.error && (
              <div
                style={{
                  borderRadius: '12px',
                  background: '#fee2e2',
                  color: '#991b1b',
                  padding: '0.9rem 1rem',
                }}
              >
                {lookupState.error}
              </div>
            )}

            {!lookupState.loading &&
              !lookupState.error &&
              lookupState.result?.data?.translations?.length ? (
              <div style={{ display: 'grid', gap: '0.9rem' }}>
                {lookupState.result.data.translations.map((translation, index) => (
                  <section
                    key={`${lookupWord}-${index}`}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '1rem',
                      background: '#f8fafc',
                    }}
                  >
                    {translation.forms?.length ? (
                      <div style={{ fontWeight: 700, marginBottom: '0.45rem' }}>
                        {translation.forms.join(', ')}
                      </div>
                    ) : null}

                    {translation.definitions?.length ? (
                      <div style={{ color: '#334155', lineHeight: 1.6 }}>
                        {translation.definitions.join('; ')}
                      </div>
                    ) : null}

                    {translation.inflections?.length ? (
                      <div style={{ marginTop: '0.8rem', display: 'grid', gap: '0.45rem' }}>
                        {translation.inflections.map((inflection, inflectionIndex) => (
                          <div
                            key={`${lookupWord}-${index}-${inflectionIndex}`}
                            style={{
                              borderRadius: '10px',
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                              padding: '0.7rem 0.8rem',
                              color: '#475569',
                            }}
                          >
                            {formatInflection(inflection) || 'Analysis available'}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </section>
                ))}
              </div>
            ) : null}

            {!lookupState.loading &&
              !lookupState.error &&
              lookupState.result &&
              !lookupState.result.data?.translations?.length && (
                <div
                  style={{
                    borderRadius: '12px',
                    background: '#eff6ff',
                    color: '#1d4ed8',
                    padding: '0.9rem 1rem',
                  }}
                >
                  No definition found for this word.
                </div>
              )}
          </div>
        </div>
      )}
    </main>
  );
}

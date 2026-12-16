import { beforeEach, describe, expect, it } from 'vitest';
import {
  addLoveNote,
  deleteLoveNote,
  heartLoveNote,
  loadLoveNotes,
  resetLoveNotes,
  togglePinLoveNote,
} from '../loveNotesStore';

describe('loveNotesStore', () => {
  beforeEach(() => {
    resetLoveNotes();
  });

  it('pre-populates 1 warm starter note on first open and supports adding pastel notes', () => {
    const initial = loadLoveNotes();
    expect(initial.length).toBe(1);
    expect(initial[0].pinned).toBe(true);
    expect(initial[0].color).toBe('rose');

    const bad = addLoveNote({ text: '   ', author: 'Vinh', color: 'sky' });
    expect(bad.ok).toBe(false);

    const added = addLoveNote({
      text: 'Tối nay đi ăn bún đậu mắm tôm nhé 💕',
      author: 'Ly',
      color: 'mint',
    });
    expect(added.ok).toBe(true);
    expect(added.note?.color).toBe('mint');
    expect(added.notes.length).toBe(2);
    // Starter note stays first while pinned
    expect(added.notes[0].id).toBe(initial[0].id);
  });

  it('supports pinning to top, heart reactions, and deleting notes cleanly without re-spawning starter', () => {
    const starter = loadLoveNotes()[0];
    const added = addLoveNote({
      text: 'Thắng Cờ Vua nợ 1 ly trà đào 🍑',
      author: 'Vinh',
      color: 'amber',
    });
    const noteId = added.note!.id;

    // Heart reaction increments cleanly
    let notes = heartLoveNote(noteId);
    notes = heartLoveNote(noteId);
    expect(notes.find((n) => n.id === noteId)?.hearts).toBe(2);

    // Unpin starter & pin new note -> new note moves to index 0
    togglePinLoveNote(starter.id);
    notes = togglePinLoveNote(noteId);
    expect(notes[0].id).toBe(noteId);
    expect(notes[0].pinned).toBe(true);

    // Deleting both notes keeps board empty cleanly
    deleteLoveNote(starter.id);
    notes = deleteLoveNote(noteId);
    expect(notes).toEqual([]);
    expect(loadLoveNotes()).toEqual([]);
  });
});

import React, { useState, useRef, useEffect, useCallback } from 'react';
import './App.css';

export default function App() {
  const editorRef = useRef(null);
  const [content, setContent] = useState('');
  const [events, setEvents] = useState([]);
  const [undoStack, setUndoStack] = useState(['']);
  const [redoStack, setRedoStack] = useState([]);
  const [chordState, setChordState] = useState(null);
  const chordTimerRef = useRef(null);
  const [highlightCallCount, setHighlightCallCount] = useState(0);
  const debounceTimerRef = useRef(null);

  // Debounced syntax highlighting function
  const triggerHighlight = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      setHighlightCallCount(prev => prev + 1);
    }, 150);
  }, []);

  // Add event to dashboard
  const addEvent = useCallback((eventType, key = '', code = '', ctrlKey = false, metaKey = false) => {
    const eventEntry = {
      id: Date.now() + Math.random(),
      type: eventType,
      key,
      code,
      ctrlKey,
      metaKey,
    };
    setEvents(prev => [...prev, eventEntry]);
  }, []);

  // Helper function to get line start position
  const getLineStart = (text, cursorPos) => {
    let pos = cursorPos - 1;
    while (pos >= 0 && text[pos] !== '\n') {
      pos--;
    }
    return pos + 1;
  };

  // Helper function to get line end position
  const getLineEnd = (text, cursorPos) => {
    let pos = cursorPos;
    while (pos < text.length && text[pos] !== '\n') {
      pos++;
    }
    return pos;
  };

  // Handle input event
  const handleInput = useCallback((e) => {
    const newContent = e.target.value;
    setContent(newContent);
    setUndoStack(prev => [...prev, newContent]);
    setRedoStack([]);
    triggerHighlight();
  }, [triggerHighlight]);

  // Handle keydown for shortcuts
  const handleKeyDown = useCallback((e) => {
    const textarea = editorRef.current;
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const isModifier = isMac ? e.metaKey : e.ctrlKey;
    const key = e.key.toLowerCase();

    // Log the event
    addEvent('keydown', e.key, e.code, e.ctrlKey, e.metaKey);

    // Save shortcut (Ctrl+S or Cmd+S)
    if ((e.ctrlKey || e.metaKey) && key === 's') {
      e.preventDefault();
      addEvent('action', 'Save', '', e.ctrlKey, e.metaKey);
      return;
    }

    // Undo shortcut (Ctrl+Z or Cmd+Z)
    if ((e.ctrlKey || e.metaKey) && key === 'z' && !e.shiftKey) {
      e.preventDefault();
      if (undoStack.length > 1) {
        const newUndoStack = [...undoStack];
        const currentState = newUndoStack.pop();
        setRedoStack(prev => [currentState, ...prev]);
        setUndoStack(newUndoStack);
        setContent(newUndoStack[newUndoStack.length - 1]);
      }
      return;
    }

    // Redo shortcut (Ctrl+Shift+Z or Cmd+Shift+Z)
    if ((e.ctrlKey || e.metaKey) && key === 'z' && e.shiftKey) {
      e.preventDefault();
      if (redoStack.length > 0) {
        const newRedoStack = [...redoStack];
        const stateToRedo = newRedoStack.shift();
        setUndoStack(prev => [...prev, stateToRedo]);
        setRedoStack(newRedoStack);
        setContent(stateToRedo);
      }
      return;
    }

    // Tab indentation (2 spaces)
    if (key === 'tab') {
      e.preventDefault();
      const start = textarea.selectionStart;
      const isShiftPressed = e.shiftKey;
      
      // Find the start of the current line
      let lineStart = start;
      while (lineStart > 0 && textarea.value[lineStart - 1] !== '\n') {
        lineStart--;
      }

      if (isShiftPressed) {
        // Outdent: remove 2 spaces from line start
        if (textarea.value.substring(lineStart, lineStart + 2) === '  ') {
          const before = textarea.value.substring(0, lineStart);
          const after = textarea.value.substring(lineStart + 2);
          const newContent = before + after;
          setContent(newContent);
          setUndoStack(prev => [...prev, newContent]);
          setRedoStack([]);
          
          setTimeout(() => {
            textarea.selectionStart = Math.max(start - 2, lineStart);
            textarea.selectionEnd = Math.max(start - 2, lineStart);
            textarea.focus();
          }, 0);
        }
      } else {
        // Indent: add 2 spaces at line start
        const before = textarea.value.substring(0, lineStart);
        const after = textarea.value.substring(lineStart);
        const newContent = before + '  ' + after;
        setContent(newContent);
        setUndoStack(prev => [...prev, newContent]);
        setRedoStack([]);
        
        setTimeout(() => {
          textarea.selectionStart = start + 2;
          textarea.selectionEnd = start + 2;
          textarea.focus();
        }, 0);
      }
      return;
    }

    // Enter key: preserve indentation
    if (key === 'enter') {
      e.preventDefault();
      const start = textarea.selectionStart;
      
      // Find the start of the current line
      let lineStart = start;
      while (lineStart > 0 && textarea.value[lineStart - 1] !== '\n') {
        lineStart--;
      }
      
      // Get the current line and extract indentation
      let lineEnd = start;
      while (lineEnd < textarea.value.length && textarea.value[lineEnd] !== '\n') {
        lineEnd++;
      }
      
      const currentLine = textarea.value.substring(lineStart, lineEnd);
      const indentMatch = currentLine.match(/^(\s*)/);
      const indentation = indentMatch ? indentMatch[1] : '';
      
      const before = textarea.value.substring(0, start);
      const after = textarea.value.substring(start);
      const newContent = before + '\n' + indentation + after;
      
      setContent(newContent);
      setUndoStack(prev => [...prev, newContent]);
      setRedoStack([]);
      
      setTimeout(() => {
        const newCursorPos = start + 1 + indentation.length;
        textarea.selectionStart = newCursorPos;
        textarea.selectionEnd = newCursorPos;
        textarea.focus();
      }, 0);
      return;
    }

    // Toggle comment shortcut (Ctrl+/ or Cmd+/)
    if ((e.ctrlKey || e.metaKey) && key === '/') {
      e.preventDefault();
      const start = textarea.selectionStart;
      
      // Find the start of the current line
      let lineStart = start;
      while (lineStart > 0 && textarea.value[lineStart - 1] !== '\n') {
        lineStart--;
      }
      
      // Get the current line and extract indentation
      let lineEnd = start;
      while (lineEnd < textarea.value.length && textarea.value[lineEnd] !== '\n') {
        lineEnd++;
      }
      
      const currentLine = textarea.value.substring(lineStart, lineEnd);
      let newContent;
      
      if (currentLine.trimStart().startsWith('// ')) {
        // Remove comment with space
        const indent = currentLine.match(/^(\s*)/)[1];
        const lineContent = currentLine.substring(indent.length);
        const uncommentedLine = indent + lineContent.replace(/^\/\/ /, '');
        newContent = textarea.value.substring(0, lineStart) + uncommentedLine + textarea.value.substring(lineEnd);
      } else if (currentLine.trimStart().startsWith('//')) {
        // Remove comment without space
        const indent = currentLine.match(/^(\s*)/)[1];
        const lineContent = currentLine.substring(indent.length);
        const uncommentedLine = indent + lineContent.replace(/^\/\//, '');
        newContent = textarea.value.substring(0, lineStart) + uncommentedLine + textarea.value.substring(lineEnd);
      } else {
        // Add comment
        const indent = currentLine.match(/^(\s*)/)[1];
        const lineContent = currentLine.substring(indent.length);
        const commentedLine = indent + '// ' + lineContent;
        newContent = textarea.value.substring(0, lineStart) + commentedLine + textarea.value.substring(lineEnd);
      }
      
      setContent(newContent);
      setUndoStack(prev => [...prev, newContent]);
      setRedoStack([]);
      return;
    }

    // Chord shortcut: Ctrl+K, Ctrl+C (or Cmd+K, Cmd+C)
    if ((e.ctrlKey || e.metaKey) && key === 'k') {
      e.preventDefault();
      
      // Clear any existing timer
      if (chordTimerRef.current) {
        clearTimeout(chordTimerRef.current);
      }
      
      setChordState('k-pressed');
      
      // Set a 2-second timeout
      chordTimerRef.current = setTimeout(() => {
        setChordState(null);
      }, 2000);
      return;
    }

    // Complete the chord: Ctrl+C after Ctrl+K
    if ((e.ctrlKey || e.metaKey) && key === 'c' && chordState === 'k-pressed') {
      e.preventDefault();
      
      if (chordTimerRef.current) {
        clearTimeout(chordTimerRef.current);
      }
      
      // Chord successful
      addEvent('action', 'Chord Success', '', e.ctrlKey, e.metaKey);
      setChordState(null);
      return;
    }

    // If chord was in progress and another key is pressed, reset
    if (chordState === 'k-pressed' && !((e.ctrlKey || e.metaKey) && key === 'c')) {
      if (chordTimerRef.current) {
        clearTimeout(chordTimerRef.current);
      }
      setChordState(null);
    }
  }, [content, undoStack, redoStack, chordState, addEvent, triggerHighlight]);

  // Handle keyup event
  const handleKeyUp = useCallback((e) => {
    addEvent('keyup', e.key, e.code, e.ctrlKey, e.metaKey);
  }, [addEvent]);

  // Handle composition events (for IME)
  const handleCompositionStart = useCallback((e) => {
    addEvent('compositionstart', '', '', false, false);
  }, [addEvent]);

  const handleCompositionEnd = useCallback((e) => {
    addEvent('compositionend', '', '', false, false);
  }, [addEvent]);

  // Expose functions to window for testing
  useEffect(() => {
    window.getEditorState = () => ({
      content,
      historySize: undoStack.length,
    });

    window.getHighlightCallCount = () => highlightCallCount;

    window.getEventLog = () => events;

    return () => {
      delete window.getEditorState;
      delete window.getHighlightCallCount;
      delete window.getEventLog;
    };
  }, [content, undoStack.length, highlightCallCount, events]);

  return (
    <div className="app-container">
      <div className="editor-section">
        <div data-test-id="editor-container" className="editor-container">
          <h2>Code Editor</h2>
          <textarea
            ref={editorRef}
            data-test-id="editor-input"
            className="editor-input"
            value={content}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            placeholder="Start typing... (Try Ctrl+S to save, Ctrl+Z to undo, Tab to indent)"
          />
        </div>
      </div>

      <div className="dashboard-section">
        <div data-test-id="event-dashboard" className="event-dashboard">
          <h2>Event Dashboard</h2>
          <div data-test-id="event-log-list" className="event-log-list">
            {events.map((event) => (
              <div
                key={event.id}
                data-test-id="event-log-entry"
                className="event-log-entry"
              >
                <span className="event-type">{event.type}</span>
                {event.key && <span className="event-key">{event.key}</span>}
                {event.code && <span className="event-code">{event.code}</span>}
                {event.ctrlKey && <span className="modifier">Ctrl</span>}
                {event.metaKey && <span className="modifier">Meta</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

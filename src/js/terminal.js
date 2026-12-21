import {
  COMMAND_EVENT,
  PROMPT_TEXT,
  COMMANDS,
  TYPING_DELAY,
  SCROLL_REFLOW_DELAY,
  MOBILE_KEYBOARD_DELAY,
  DESKTOP_POINTER_QUERY,
  CSS_CLASS,
} from './config.js';
import { COMMAND_HANDLERS, handleStaticCommand, handleUnknownCommand } from './handlers.js';

export class Terminal {
  /**
   * Sets up DOM references and starts the boot sequence.
   */
  constructor() {
    this.outputDiv = document.getElementById('output');
    this.hiddenInput = /** @type {HTMLInputElement} */ (document.getElementById('hidden-input'));
    this.typerSpan = document.getElementById('typer');
    this.promptSpan = document.querySelector('.command-line .prompt');
    this.commandLine = /** @type {HTMLElement} */ (document.querySelector('.command-line'));
    this.terminalElement = document.getElementById('terminal');
    this.windowElement = this.terminalElement.closest('.window');
    this.commandHistory = [];
    this.historyIndex = 0;

    this.init();
  }

  /**
   * Renders the prompt and binds input events.
   * @returns {void}
   */
  init() {
    this.promptSpan.textContent = PROMPT_TEXT;
    // Focus on load so typing goes straight to the terminal, but not on touch devices, where it would pop up the keyboard.
    this.setPromptReady(true, window.matchMedia(DESKTOP_POINTER_QUERY).matches);
    this.bindEvents();
  }

  /**
   * Scrolls the terminal output to the bottom.
   * @returns {void}
   */
  scrollToBottom() {
    this.terminalElement.scrollTop = this.terminalElement.scrollHeight;
  }

  /**
   * Sets the hidden input value and syncs the visible typer span.
   * @param {string} value
   * @returns {void}
   */
  setInput(value) {
    this.hiddenInput.value = value;
    this.typerSpan.textContent = value;
  }

  /**
   * Shows or hides the command prompt and toggles the hidden input accordingly.
   * @param {boolean} isReady - Whether the prompt should be shown and accept input.
   * @param {boolean} [focus=true] - Whether to focus the input when showing the prompt.
   * @returns {void}
   */
  setPromptReady(isReady, focus = true) {
    if (isReady) {
      this.commandLine.style.display = 'flex';
      this.hiddenInput.disabled = false;
      if (focus) this.hiddenInput.focus({ preventScroll: true });
      // Delay slightly to allow DOM reflow for display:flex and mobile keyboard animation
      setTimeout(() => this.scrollToBottom(), SCROLL_REFLOW_DELAY);
    } else {
      this.commandLine.style.display = 'none';
      this.hiddenInput.disabled = true;
    }
  }

  /**
   * Animates text into `targetElement` one character at a time.
   * When `isHTML` is true, the text is tokenized so HTML tags are inserted
   * instantly while visible characters are still typed one by one.
   * @param {string} text - The text (plain or HTML) to type out.
   * @param {Element} targetElement - The element to type into.
   * @param {number} speed - Delay in ms between each typed character.
   * @param {() => void} [callback] - Called once typing finishes.
   * @param {boolean} [isHTML=false] - Whether `text` contains HTML markup.
   * @returns {void}
   */
  typeWriter(text, targetElement, speed, callback, isHTML = false) {
    if (!isHTML) {
      let i = 0;
      /**
       * Types the next character, then reschedules itself until the text is exhausted.
       */
      const type = () => {
        if (i < text.length) {
          targetElement.textContent += text.charAt(i++);
          this.scrollToBottom();
          setTimeout(type, speed);
        } else if (callback) callback();
      };
      type();
      return;
    }

    // Tokenize HTML into tags and plain-text segments so tags are added
    // instantly while visible characters are typed one by one
    const tokens = [];
    const regex = /(<[^>]*>|[^<]+)/g;
    let m;
    while ((m = regex.exec(text)) !== null) tokens.push(m[0]);

    let ti = 0,
      ci = 0;
    let currentOut = '';

    /**
     * Reveals the next token: tags instantly, text one character at a time.
     */
    const type = () => {
      if (ti >= tokens.length) {
        if (callback) callback();
        return;
      }
      const token = tokens[ti];
      if (token.startsWith('<')) {
        currentOut += token;
        targetElement.innerHTML = currentOut;
        this.scrollToBottom();
        ti++;
        setTimeout(type, 0);
      } else {
        if (ci < token.length) {
          currentOut += token.charAt(ci++);
          targetElement.innerHTML = currentOut;
          this.scrollToBottom();
          setTimeout(type, speed);
        } else {
          ci = 0;
          ti++;
          type();
        }
      }
    };
    type();
  }

  /**
   * Creates a new `.output-line` div, without appending it to the terminal.
   * @returns {HTMLDivElement}
   */
  createOutputLine() {
    const line = document.createElement('div');
    line.className = 'output-line';
    return line;
  }

  /**
   * Appends a new output line to the terminal, typing it out unless `content` is a DOM node.
   * @param {string|Node} content - The text/HTML to type out, or a DOM node to insert directly.
   * @param {boolean} [isHTML=false] - Whether `content` is HTML markup (ignored if `content` is a Node).
   * @param {boolean} [isError=false] - Whether to style the line as an error.
   * @returns {Promise<void>} Resolves once the content has been fully added.
   */
  appendOutputLine(content, isHTML = false, isError = false) {
    return new Promise((resolve) => {
      const line = this.createOutputLine();
      if (isError) line.classList.add(CSS_CLASS.ERROR_TEXT);

      this.outputDiv.appendChild(line);

      if (content instanceof Node) {
        line.appendChild(content);
        resolve();
      } else {
        this.typeWriter(content, line, TYPING_DELAY, resolve, isHTML);
      }
    });
  }

  /**
   * Processes a submitted command: records it in history, echoes it to the output,
   * and dispatches to the matching handler.
   * @param {string} commandInput - The raw command text entered by the user.
   * @returns {void}
   */
  handleCommand(commandInput) {
    if (commandInput.trim() !== '') {
      this.commandHistory.push(commandInput);
    }
    this.historyIndex = this.commandHistory.length;

    const command = commandInput.toLowerCase();

    const historyLine = this.createOutputLine();
    historyLine.innerHTML = `<span class="prompt">${PROMPT_TEXT}</span>`;
    historyLine.appendChild(document.createTextNode(commandInput));
    this.outputDiv.appendChild(historyLine);

    this.hiddenInput.value = '';
    this.typerSpan.textContent = '';
    this.scrollToBottom();

    document.dispatchEvent(
      new CustomEvent(COMMAND_EVENT, { detail: { command, known: Object.hasOwn(COMMANDS, command) } }),
    );

    if (command === '') return;

    this.setPromptReady(false);

    if (command === 'clear') {
      this.outputDiv.innerHTML = '';
      this.setPromptReady(true);
      return;
    }

    const blankLine = this.createOutputLine();
    this.outputDiv.appendChild(blankLine);

    const action =
      COMMAND_HANDLERS[command]?.(this) ??
      (COMMANDS[command]?.file ? handleStaticCommand(this, command) : handleUnknownCommand(this, command));
    action.finally(() => this.setPromptReady(true));
  }

  /**
   * Wires up keyboard, focus, and click handlers for the hidden input.
   * @returns {void}
   */
  bindEvents() {
    this.hiddenInput.addEventListener('input', () => {
      const filtered = this.hiddenInput.value.toLowerCase();
      if (filtered !== this.hiddenInput.value) {
        this.setInput(filtered);
      }
      this.typerSpan.textContent = this.hiddenInput.value;
      this.scrollToBottom();
    });

    this.hiddenInput.addEventListener('focus', () => {
      // Handle mobile keyboard popping up
      setTimeout(() => this.scrollToBottom(), MOBILE_KEYBOARD_DELAY);
    });

    this.hiddenInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.handleCommand(this.hiddenInput.value.trim());
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.historyIndex > 0) {
          this.historyIndex--;
          this.setInput(this.commandHistory[this.historyIndex]);
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.historyIndex < this.commandHistory.length - 1) {
          this.historyIndex++;
          this.setInput(this.commandHistory[this.historyIndex]);
        } else if (this.historyIndex === this.commandHistory.length - 1) {
          this.historyIndex++;
          this.setInput('');
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const currentInput = this.hiddenInput.value.toLowerCase();
        if (!currentInput) return;
        const matches = Object.keys(COMMANDS).filter((cmd) => cmd.startsWith(currentInput));
        if (matches.length === 1) {
          this.setInput(matches[0]);
        } else if (matches.length > 1) {
          const hint = this.createOutputLine();
          hint.textContent = matches.join('   ');
          this.outputDiv.appendChild(hint);
          this.scrollToBottom();
        }
      }
    });

    // Clicking inside the terminal window focuses the input, unless the click was on a link or button, or ended a text selection.
    this.windowElement.addEventListener('click', (e) => {
      if (/** @type {Element} */ (e.target).closest('a, button') || window.getSelection()?.toString()) return;
      this.hiddenInput.focus({ preventScroll: true });
    });
  }
}

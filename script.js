(() => {
  const SIZE = 5;
  const WIN_LEN = 3;

  const PLAYERS = [
    { name: 'Player 1', shape: 'circle', color: '#ff5c7c' },
    { name: 'Player 2', shape: 'x', color: '#4c6ef5' },
    { name: 'Player 3', shape: 'triangle', color: '#ffb020' },
    { name: 'Player 4', shape: 'square', color: '#2ec4b6' },
  ];

  const SCORES_KEY = 'quadTacToeScores';

  let board = createEmptyBoard();
  let currentPlayer = 0;
  let startPlayer = 0;
  let gameOver = false;
  let scores = loadScores();

  const boardEl = document.getElementById('board');
  const playersBarEl = document.getElementById('playersBar');
  const turnTextEl = document.getElementById('turnText');
  const turnShapeEl = document.getElementById('turnShape');
  const turnBannerEl = document.getElementById('turnBanner');
  const winOverlayEl = document.getElementById('winOverlay');
  const winShapeEl = document.getElementById('winShape');
  const winTitleEl = document.getElementById('winTitle');
  const winSubEl = document.getElementById('winSub');
  const confettiLayerEl = document.getElementById('confettiLayer');

  function createEmptyBoard() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  }

  function loadScores() {
    try {
      const raw = localStorage.getItem(SCORES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 4) return parsed;
      }
    } catch (e) { /* ignore corrupt storage */ }
    return [0, 0, 0, 0];
  }

  function saveScores() {
    localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
  }

  function shapeSVG(shape, color) {
    const s = `stroke="${color}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
    switch (shape) {
      case 'circle':
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4" ${s}/></svg>`;
      case 'x':
        return `<svg viewBox="0 0 24 24"><path d="M5 5 L19 19 M19 5 L5 19" ${s}/></svg>`;
      case 'triangle':
        return `<svg viewBox="0 0 24 24"><path d="M12 3.5 L21 20.5 L3 20.5 Z" ${s}/></svg>`;
      case 'square':
        return `<svg viewBox="0 0 24 24"><rect x="4.2" y="4.2" width="15.6" height="15.6" rx="3" ${s}/></svg>`;
      default:
        return '';
    }
  }

  function buildBoard() {
    boardEl.innerHTML = '';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement('button');
        cell.className = 'cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.addEventListener('click', onCellClick);
        boardEl.appendChild(cell);
      }
    }
  }

  function buildPlayersBar() {
    playersBarEl.innerHTML = '';
    PLAYERS.forEach((p, i) => {
      const chip = document.createElement('div');
      chip.className = 'player-chip';
      chip.id = `chip-${i}`;
      chip.innerHTML = `
        <span class="chip-shape">${shapeSVG(p.shape, p.color)}</span>
        <span class="chip-name">${p.name}</span>
        <span class="chip-score" id="score-${i}">0</span>
      `;
      playersBarEl.appendChild(chip);
    });
  }

  function renderPlayersBar() {
    PLAYERS.forEach((p, i) => {
      const chip = document.getElementById(`chip-${i}`);
      chip.classList.toggle('active', i === currentPlayer && !gameOver);
      document.getElementById(`score-${i}`).textContent = scores[i];
    });
  }

  function renderTurnBanner() {
    const p = PLAYERS[currentPlayer];
    turnShapeEl.innerHTML = shapeSVG(p.shape, p.color);
    turnTextEl.textContent = `${p.name}'s turn`;
    turnBannerEl.style.boxShadow = `0 8px 18px ${hexToRgba(p.color, 0.35)}`;
  }

  function hexToRgba(hex, alpha) {
    const v = hex.replace('#', '');
    const r = parseInt(v.substring(0, 2), 16);
    const g = parseInt(v.substring(2, 4), 16);
    const b = parseInt(v.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function inBounds(r, c) {
    return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  }

  function checkWin(r, c, symbol) {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (const [dr, dc] of dirs) {
      const cells = [[r, c]];

      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc) && board[nr][nc] === symbol) {
        cells.push([nr, nc]);
        nr += dr; nc += dc;
      }

      nr = r - dr; nc = c - dc;
      while (inBounds(nr, nc) && board[nr][nc] === symbol) {
        cells.unshift([nr, nc]);
        nr -= dr; nc -= dc;
      }

      if (cells.length >= WIN_LEN) return cells;
    }
    return null;
  }

  function isBoardFull() {
    return board.every(row => row.every(cell => cell !== null));
  }

  function onCellClick(e) {
    if (gameOver) return;
    const r = Number(e.currentTarget.dataset.r);
    const c = Number(e.currentTarget.dataset.c);
    if (board[r][c] !== null) return;

    const playerIndex = currentPlayer;
    board[r][c] = playerIndex;

    const cellEl = e.currentTarget;
    cellEl.classList.add('filled');
    cellEl.innerHTML = shapeSVG(PLAYERS[playerIndex].shape, PLAYERS[playerIndex].color);

    const winningCells = checkWin(r, c, playerIndex);
    if (winningCells) {
      endRound(playerIndex, winningCells);
      return;
    }

    if (isBoardFull()) {
      endRound(null, []);
      return;
    }

    currentPlayer = (currentPlayer + 1) % 4;
    renderPlayersBar();
    renderTurnBanner();
  }

  function endRound(winnerIndex, winningCells) {
    gameOver = true;

    winningCells.forEach(([r, c]) => {
      const idx = r * SIZE + c;
      boardEl.children[idx].classList.add('win');
    });

    if (winnerIndex !== null) {
      scores[winnerIndex] += 1;
      saveScores();
      renderPlayersBar();
      showWinOverlay(winnerIndex);
      launchConfetti(PLAYERS[winnerIndex].color);
    } else {
      showWinOverlay(null);
    }
  }

  function showWinOverlay(winnerIndex) {
    if (winnerIndex === null) {
      winShapeEl.innerHTML = '';
      winTitleEl.textContent = "It's a Draw!";
      winSubEl.textContent = 'The board is full — no winner this round.';
    } else {
      const p = PLAYERS[winnerIndex];
      winShapeEl.innerHTML = shapeSVG(p.shape, p.color);
      winTitleEl.textContent = `${p.name} Wins!`;
      winSubEl.textContent = `${WIN_LEN} in a row!`;
    }
    winOverlayEl.classList.remove('hidden');
  }

  function hideWinOverlay() {
    winOverlayEl.classList.add('hidden');
  }

  function launchConfetti(color) {
    const colors = [color, '#ffe066', '#4c6ef5', '#ff5c7c', '#2ec4b6', '#ffb020'];
    const count = 60;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      const size = 6 + Math.random() * 6;
      piece.style.width = `${size}px`;
      piece.style.height = `${size * 0.4}px`;
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      const duration = 2.2 + Math.random() * 1.6;
      piece.style.animationDuration = `${duration}s`;
      piece.style.animationDelay = `${Math.random() * 0.4}s`;
      confettiLayerEl.appendChild(piece);
      setTimeout(() => piece.remove(), (duration + 0.5) * 1000);
    }
  }

  function newRound() {
    board = createEmptyBoard();
    gameOver = false;
    startPlayer = (startPlayer + 1) % 4;
    currentPlayer = startPlayer;
    buildBoard();
    renderPlayersBar();
    renderTurnBanner();
    hideWinOverlay();
  }

  function resetScores() {
    if (!window.confirm('Reset all scores to zero?')) return;
    scores = [0, 0, 0, 0];
    saveScores();
    renderPlayersBar();
  }

  document.getElementById('newRoundBtn').addEventListener('click', newRound);
  document.getElementById('menuBtn').addEventListener('click', newRound);
  document.getElementById('resetScoresBtn').addEventListener('click', resetScores);
  document.getElementById('playAgainBtn').addEventListener('click', newRound);

  buildBoard();
  buildPlayersBar();
  renderPlayersBar();
  renderTurnBanner();
})();

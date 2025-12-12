const boardElement = document.getElementById('chess-board');
const statusDisplay = document.getElementById('status-display');
const resetBtn = document.getElementById('reset-btn');
const modePvpBtn = document.getElementById('mode-pvp');
const modePveBtn = document.getElementById('mode-pve');

const PIECES = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

// Game State
let board = [];
let turn = 'w';
let selectedSquare = null;
let currentLegalMoves = [];
let castling = { w: { k: true, q: true }, b: { k: true, q: true } };
let enPassant = null; // {r, c} of the square skipped by a double pawn push
let gameOver = false;
let gameMode = 'pvp'; // 'pvp' or 'pve'

// Initialize Game
function initGame() {
    board = [
        ['br', 'bn', 'bb', 'bq', 'bk', 'bb', 'bn', 'br'],
        ['bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp'],
        Array(8).fill(null),
        Array(8).fill(null),
        Array(8).fill(null),
        Array(8).fill(null),
        ['wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp'],
        ['wr', 'wn', 'wb', 'wq', 'wk', 'wb', 'wn', 'wr']
    ];

    turn = 'w';
    castling = { w: { k: true, q: true }, b: { k: true, q: true } };
    enPassant = null;
    selectedSquare = null;
    currentLegalMoves = [];
    gameOver = false;

    updateStatus();
    renderBoard();
}

// Mode Selection
modePvpBtn.onclick = () => setGameMode('pvp');
modePveBtn.onclick = () => setGameMode('pve');

function setGameMode(mode) {
    gameMode = mode;
    modePvpBtn.classList.toggle('active', mode === 'pvp');
    modePveBtn.classList.toggle('active', mode === 'pve');
    initGame();
}

resetBtn.onclick = initGame;



// --- Rendering ---

function renderBoard() {
    boardElement.innerHTML = '';

    const kingInCheck = isCheck(turn) ? findKing(turn, board) : null;

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const square = document.createElement('div');
            square.classList.add('square');
            square.classList.add((r + c) % 2 === 0 ? 'light' : 'dark');
            square.dataset.row = r;
            square.dataset.col = c;

            // Highlight check
            if (kingInCheck && kingInCheck.r === r && kingInCheck.c === c) {
                square.classList.add('check');
            }

            const pieceCode = board[r][c];
            if (pieceCode) {
                const pColor = pieceCode[0];
                const pType = pieceCode[1];
                const pieceSpan = document.createElement('span');
                pieceSpan.classList.add('piece', pColor === 'w' ? 'white' : 'black');
                pieceSpan.textContent = PIECES[pColor][pType];
                square.appendChild(pieceSpan);
            }

            // Highlight Selection
            if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
                square.classList.add('selected');
            }

            // Highlight valid moves
            const move = currentLegalMoves.find(m => m.to.r === r && m.to.c === c);
            if (move) {
                square.classList.add('valid-move');
                // Optional: distinct style for captures?
            }

            square.onclick = () => handleSquareClick(r, c);
            boardElement.appendChild(square);
        }
    }
}

// --- Interaction ---

function handleSquareClick(r, c) {
    if (gameOver) return;

    const clickedPiece = board[r][c];
    const isOwnPiece = clickedPiece && clickedPiece[0] === turn;

    // Select Piece
    if (isOwnPiece) {
        selectedSquare = { r, c };
        currentLegalMoves = getLegalMovesForPiece(r, c, board, true);
        renderBoard();
        return;
    }

    // Move Piece
    if (selectedSquare) {
        const move = currentLegalMoves.find(m => m.to.r === r && m.to.c === c);
        if (move) {
            makeMove(move);
        } else {
            // Deselect
            selectedSquare = null;
            currentLegalMoves = [];
            renderBoard();
        }
    }
}

function makeMove(move) {
    const { from, to, special } = move;
    const piece = board[from.r][from.c];
    const color = piece[0];
    const type = piece[1];

    // Update Board
    board[to.r][to.c] = piece;
    board[from.r][from.c] = null;

    // Handle En Passant Capture
    if (special === 'enpassant') {
        const captureRow = from.r; // The pawn being captured is on the same rank as start
        const captureCol = to.c;
        board[captureRow][captureCol] = null;
    }

    // Handle Castling Move (Rook)
    if (special === 'castling') {
        if (to.c === 6) { // Kingside
            const rook = board[to.r][7];
            board[to.r][5] = rook;
            board[to.r][7] = null;
        } else if (to.c === 2) { // Queenside
            const rook = board[to.r][0];
            board[to.r][3] = rook;
            board[to.r][0] = null;
        }
    }

    // Handle Promotion (Auto-Queen)
    if (type === 'p' && (to.r === 0 || to.r === 7)) {
        board[to.r][to.c] = color + 'q';
    }

    // Update State: En Passant Target
    if (type === 'p' && Math.abs(to.r - from.r) === 2) {
        enPassant = { r: (from.r + to.r) / 2, c: from.c };
    } else {
        enPassant = null;
    }

    // Update State: Castling Rights
    if (type === 'k') {
        castling[color].k = false;
        castling[color].q = false;
    } else if (type === 'r') {
        if (from.r === (color === 'w' ? 7 : 0)) {
            if (from.c === 0) castling[color].q = false;
            if (from.c === 7) castling[color].k = false;
        }
    }
    // If rook is captured
    if (move.captured) {
        // Logic to remove castling right if opponent captures my rook is implicit
        // because the rook is gone, but we should strictly update flags if we want to be pedantic.
        // However, checking piece existence in castling logic is safer.
        // We'll leave flags for "has moved" state.
    }

    // Switch Turn
    turn = turn === 'w' ? 'b' : 'w';
    selectedSquare = null;
    currentLegalMoves = [];

    // Check End Game
    if (isCheckMate(turn)) {
        gameOver = true;
        updateStatus(`Checkmate! ${turn === 'w' ? 'Black' : 'White'} wins!`);
    } else if (isStaleMate(turn)) {
        gameOver = true;
        updateStatus("Stalemate! Draw.");
    } else {
        const checkStatus = isCheck(turn) ? " (Check!)" : "";
        updateStatus(`${turn === 'w' ? "White's" : "Black's"} Turn${checkStatus}`);
    }

    renderBoard();

    // Trigger Bot Move
    if (!gameOver && gameMode === 'pve' && turn === 'b') {
        setTimeout(playBotMove, 500);
    }
}

function updateStatus(msg) {
    if (msg) {
        statusDisplay.textContent = msg;
    } else {
        statusDisplay.textContent = turn === 'w' ? "White's Turn" : "Black's Turn";
    }
}

// --- Logic Implementation ---

function getLegalMovesForPiece(r, c, currentBoard, checkSafety) {
    const piece = currentBoard[r][c];
    if (!piece) return [];

    // 1. Get Pseudo-Legal Moves (geometry only)
    let moves = getPseudoLegalMoves(r, c, piece, currentBoard);

    // 2. Filter for King Safety
    if (checkSafety) {
        moves = moves.filter(move => {
            // Simulate
            const copy = cloneBoard(currentBoard);
            // Apply move on copy
            copy[move.to.r][move.to.c] = copy[move.from.r][move.from.c];
            copy[move.from.r][move.from.c] = null;

            // Special handling for simulation (En Passant / Castling)
            if (move.special === 'enpassant') {
                copy[move.from.r][move.to.c] = null;
            }
            // For castling, checking the King's destination safety is mostly handled in generation,
            // but we must ensure the King isn't in check *after* the move too (standard check).
            // (Actually castling rules are strict: can't castle OUT of check, THROUGH check, or INTO check.
            //  The FROM and THROUGH checks are done in generation. The INTO check is this filter.)

            return !isCheck(piece[0], copy);
        });
    }

    return moves;
}

function getPseudoLegalMoves(r, c, piece, textBoard) {
    const moves = [];
    const type = piece[1];
    const color = piece[0];
    const opponent = color === 'w' ? 'b' : 'w';

    const addMove = (tr, tc, special = null) => {
        moves.push({ from: { r, c }, to: { r: tr, c: tc }, special, captured: textBoard[tr][tc] });
    };

    if (type === 'p') {
        const forward = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;

        // Push 1
        if (isEmpty(r + forward, c, textBoard)) {
            addMove(r + forward, c);
            // Push 2
            if (r === startRow && isEmpty(r + forward * 2, c, textBoard)) {
                addMove(r + forward * 2, c);
            }
        }

        // Capture
        [[forward, -1], [forward, 1]].forEach(([dr, dc]) => {
            const tr = r + dr;
            const tc = c + dc;
            if (isValidPos(tr, tc)) {
                if (isColor(tr, tc, opponent, textBoard)) {
                    addMove(tr, tc);
                } else if (enPassant && enPassant.r === tr && enPassant.c === tc) {
                    addMove(tr, tc, 'enpassant');
                }
            }
        });
    }
    else if (type === 'n') {
        const offsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        offsets.forEach(([dr, dc]) => {
            const tr = r + dr;
            const tc = c + dc;
            if (isValidPos(tr, tc)) {
                if (isEmpty(tr, tc, textBoard) || isColor(tr, tc, opponent, textBoard)) {
                    addMove(tr, tc);
                }
            }
        });
    }
    else if (type === 'k') {
        const offsets = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
        offsets.forEach(([dr, dc]) => {
            const tr = r + dr;
            const tc = c + dc;
            if (isValidPos(tr, tc)) {
                if (isEmpty(tr, tc, textBoard) || isColor(tr, tc, opponent, textBoard)) {
                    addMove(tr, tc);
                }
            }
        });

        // Castling
        // Requirements: 
        // 1. King hasn't moved (rights).
        // 2. Rook hasn't moved (rights).
        // 3. Squares between are empty.
        // 4. King not in check.
        // 5. Square king passes through not attacked.
        // 6. Target square not attacked (handled by main filter).

        if (castling[color].k && castling[color].q && !isCheck(color, textBoard)) {
            // This check above is slightly too aggressive, checking both rights. 
            // Correct logic:
        }

        // Re-implement proper castling block
        if (!isCheck(color, textBoard)) {
            const rank = color === 'w' ? 7 : 0;
            if (r === rank && c === 4) { // King on starting square
                // Kingside
                if (castling[color].k) {
                    if (isEmpty(rank, 5, textBoard) && isEmpty(rank, 6, textBoard)) {
                        // Check if square 5 is attacked
                        if (!isSquareAttacked(rank, 5, opponent, textBoard)) {
                            // Check rook exists (sanity check)
                            if (textBoard[rank][7] === color + 'r') {
                                addMove(rank, 6, 'castling');
                            }
                        }
                    }
                }
                // Queenside
                if (castling[color].q) {
                    if (isEmpty(rank, 3, textBoard) && isEmpty(rank, 2, textBoard) && isEmpty(rank, 1, textBoard)) {
                        if (!isSquareAttacked(rank, 3, opponent, textBoard)) {
                            if (textBoard[rank][0] === color + 'r') {
                                addMove(rank, 2, 'castling');
                            }
                        }
                    }
                }
            }
        }
    }
    else {
        // Sliding: b, r, q
        const directions = {
            'b': [[-1, -1], [-1, 1], [1, -1], [1, 1]],
            'r': [[-1, 0], [1, 0], [0, -1], [0, 1]],
            'q': [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]
        };

        directions[type].forEach(([dr, dc]) => {
            let tr = r + dr;
            let tc = c + dc;
            while (isValidPos(tr, tc)) {
                if (isEmpty(tr, tc, textBoard)) {
                    addMove(tr, tc);
                } else {
                    if (isColor(tr, tc, opponent, textBoard)) {
                        addMove(tr, tc);
                    }
                    break;
                }
                tr += dr;
                tc += dc;
            }
        });
    }

    return moves;
}

// --- Helpers ---

function isCheck(color, queryBoard = board) {
    const kingPos = findKing(color, queryBoard);
    if (!kingPos) return true; // Should not happen unless king captured (bug)
    const opponent = color === 'w' ? 'b' : 'w';
    return isSquareAttacked(kingPos.r, kingPos.c, opponent, queryBoard);
}

function isCheckMate(color) {
    if (!isCheck(color)) return false;
    return getAllLegalMoves(color).length === 0;
}

function isStaleMate(color) {
    if (isCheck(color)) return false;
    return getAllLegalMoves(color).length === 0;
}

function getAllLegalMoves(color) {
    let allMoves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] && board[r][c][0] === color) {
                allMoves = allMoves.concat(getLegalMovesForPiece(r, c, board, true));
            }
        }
    }
    return allMoves;
}

function isSquareAttacked(r, c, attackerColor, currentBoard) {
    // Reverse logic: Check if a piece of 'attackerColor' can move to (r,c)
    // Actually, easier to check if (r,c) is hit by any enemy piece geometry.

    // 1. Pawn attacks
    const pawnDir = attackerColor === 'w' ? 1 : -1; // Attacking pawn comes from this direction? 
    // No, White Pawn at (r+1, c±1) attacks (r,c).
    // If Attacker is White (bottom, moving up), it attacks squares with higher index? No, lower index.
    // White Pawns are at row 6 moving to 0. They attack (r-1).
    // So if checking if Square X is attacked by White, look at X+1.
    const forward = attackerColor === 'w' ? 1 : -1;
    if (isValidPos(r + forward, c - 1) && currentBoard[r + forward][c - 1] === attackerColor + 'p') return true;
    if (isValidPos(r + forward, c + 1) && currentBoard[r + forward][c + 1] === attackerColor + 'p') return true;

    // 2. Knight attacks
    const knights = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (let d of knights) {
        if (isValidPos(r + d[0], c + d[1]) && currentBoard[r + d[0]][c + d[1]] === attackerColor + 'n') return true;
    }

    // 3. Sliding Attacks (Bishop/Queen, Rook/Queen)
    const diags = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    const straights = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    // Diagonals
    for (let d of diags) {
        let tr = r + d[0];
        let tc = c + d[1];
        while (isValidPos(tr, tc)) {
            const target = currentBoard[tr][tc];
            if (target) {
                if (target === attackerColor + 'b' || target === attackerColor + 'q') return true;
                break; // Blocked by something else
            }
            tr += d[0];
            tc += d[1];
        }
    }

    // Straights
    for (let d of straights) {
        let tr = r + d[0];
        let tc = c + d[1];
        while (isValidPos(tr, tc)) {
            const target = currentBoard[tr][tc];
            if (target) {
                if (target === attackerColor + 'r' || target === attackerColor + 'q') return true;
                break;
            }
            tr += d[0];
            tc += d[1];
        }
    }

    // 4. King Attacks
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            if (isValidPos(r + dr, c + dc) && currentBoard[r + dr][c + dc] === attackerColor + 'k') return true;
        }
    }

    return false;
}

function findKing(color, currentBoard) {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (currentBoard[r][c] === color + 'k') return { r, c };
        }
    }
    return null;
}

function cloneBoard(currentBoard) {
    return currentBoard.map(row => [...row]);
}

function isValidPos(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isEmpty(r, c, currentBoard) {
    return isValidPos(r, c) && currentBoard[r][c] === null;
}

function isColor(r, c, color, currentBoard) {
    return isValidPos(r, c) && currentBoard[r][c] && currentBoard[r][c][0] === color;
}

initGame();

// --- Bot Logic (Minimax) ---

function playBotMove() {
    if (gameOver) return;

    // Clone board for analysis
    const boardClone = cloneBoard(board);
    // Depth 3 is decent for a basic bot
    const bestMove = getBestMove(boardClone, 3);

    if (bestMove) {
        // Find the move in current legal moves context
        const legalMoves = getAllLegalMoves('b');
        const move = legalMoves.find(m =>
            m.from.r === bestMove.from.r && m.from.c === bestMove.from.c &&
            m.to.r === bestMove.to.r && m.to.c === bestMove.to.c
        );

        if (move) {
            makeMove(move);
        } else {
            console.error("Bot tried illegal move", bestMove);
        }
    }
}

function getBestMove(gameBoard, depth) {
    return minimaxRoot(depth, false); // Black is minimizing (if using positive=white) or maximizing (if using own perspective)? 
    // Standard: Alpha-Beta Minimax usually passes 'isMaximizing'
    // Let's assume the root is the "Maximizing Player" for the purpose of the algorithm if we invert scores?
    // No, standard Minimax:
    // White tries to Maximize. Black tries to Minimize.
    // So if it's Black's turn (Bot), we call minimax with isMaximizing=FALSE.
}

function minimaxRoot(depth, isMaximizing) {
    const moves = getAllLegalMovesForBoard(board, 'b');
    let bestMove = null;
    let bestValue = Infinity; // Black starts with worst possible score (Infinity) and tries to minimize it

    for (let move of moves) {
        const newBoard = applyMove(board, move);
        const value = minimax(newBoard, depth - 1, -10000, 10000, !isMaximizing); // Next is White (true)
        if (value <= bestValue) { // Lower is better for Black
            bestValue = value;
            bestMove = move;
        }
    }
    return bestMove;
}

function minimax(gameBoard, depth, alpha, beta, isMaximizing) {
    if (depth === 0) {
        return evaluateBoard(gameBoard); // Positive for White advantage, Negative for Black
    }

    const currentTurn = isMaximizing ? 'w' : 'b';
    const moves = getAllLegalMovesForBoard(gameBoard, currentTurn);

    if (moves.length === 0) {
        if (isCheck(currentTurn, gameBoard)) {
            return isMaximizing ? -10000 : 10000; // If White in checkmate -> Black wins (High Score? No, Low Score)
            // Wait.
            // If White is maximizing and has no moves + in check -> White Lost. Return -10000.
            // If Black is minimizing and has no moves + in check -> Black Lost. Return 10000.
            // Correct.
        }
        return 0; // Stalemate
    }

    if (isMaximizing) { // White
        let maxEval = -Infinity;
        for (let move of moves) {
            const newBoard = applyMove(gameBoard, move);
            const evaluation = minimax(newBoard, depth - 1, alpha, beta, false);
            maxEval = Math.max(maxEval, evaluation);
            alpha = Math.max(alpha, evaluation);
            if (beta <= alpha) break;
        }
        return maxEval;
    } else { // Black
        let minEval = Infinity;
        for (let move of moves) {
            const newBoard = applyMove(gameBoard, move);
            const evaluation = minimax(newBoard, depth - 1, alpha, beta, true);
            minEval = Math.min(minEval, evaluation);
            beta = Math.min(beta, evaluation);
            if (beta <= alpha) break;
        }
        return minEval;
    }
}

function evaluateBoard(gameBoard) {
    let totalEvaluation = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            totalEvaluation += getPieceValue(gameBoard[r][c], r, c);
        }
    }
    return totalEvaluation;
}

function getPieceValue(piece, r, c) {
    if (piece === null) return 0;

    const getAbsoluteValue = (piece) => {
        const type = piece[1];
        if (type === 'p') return 10;
        if (type === 'r') return 50;
        if (type === 'n') return 30;
        if (type === 'b') return 30;
        if (type === 'q') return 90;
        if (type === 'k') return 900;
        return 0;
    };

    const absValue = getAbsoluteValue(piece);
    return piece[0] === 'w' ? absValue : -absValue;
}

function applyMove(gameBoard, move) {
    const newBoard = cloneBoard(gameBoard);
    const { from, to } = move;
    newBoard[to.r][to.c] = newBoard[from.r][from.c];
    newBoard[from.r][from.c] = null;
    return newBoard;
}

function getAllLegalMovesForBoard(gameBoard, color) {
    let allMoves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (gameBoard[r][c] && gameBoard[r][c][0] === color) {
                const moves = getLegalMovesForPiece(r, c, gameBoard, true);
                allMoves = allMoves.concat(moves);
            }
        }
    }
    return allMoves;
}

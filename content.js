console.log("Content script loaded");

// ==========================================
// SHARED UTILITIES
// ==========================================

/**
 * Simulates a physical click on an element by dispatching necessary events.
 * @param {HTMLElement} element - The element to click.
 */
const clickElement = (element) => {
    if (!element) return;
    element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
};

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// ==========================================
// SUDOKU SOLVER
// ==========================================

class SudokuSolver {
    constructor() {
        this.SIZE = 6;
        this.SUB_ROWS = 2;
        this.SUB_COLS = 3;
        this.board = Array.from({ length: this.SIZE }, () => Array(this.SIZE).fill(0));
        
        // Tracking sets for constraints
        this.rowUsed = Array.from({ length: this.SIZE }, () => new Set());
        this.colUsed = Array.from({ length: this.SIZE }, () => new Set());
        this.boxUsed = Array.from({ length: this.SIZE }, () => new Set());
    }

    /**
     * Calculates the box index for a given row and column.
     */
    getBoxIndex(r, c) {
        return Math.floor(r / this.SUB_ROWS) * this.SUB_ROWS + Math.floor(c / this.SUB_COLS);
    }

    /**
     * Reads the Sudoku grid from the DOM and populates the board state.
     */
    readBoard() {
        const grid = document.getElementsByClassName("sudoku-grid");
        if (!grid || grid.length === 0) return;
        
        const cells = grid[0].querySelectorAll(":scope > div");
        cells.forEach((cell, index) => {
            const r = Math.floor(index / this.SIZE);
            const c = index % this.SIZE;
            const val = cell.innerText.trim();
            this.board[r][c] = val === "" ? 0 : parseInt(val);
        });
        
        console.log("Initial Sudoku Board: ", this.board);
        this.initializeTracking();
    }

    /**
     * Initializes constraint tracking based on the initial board state.
     */
    initializeTracking() {
        // Reset tracking
        this.rowUsed = Array.from({ length: this.SIZE }, () => new Set());
        this.colUsed = Array.from({ length: this.SIZE }, () => new Set());
        this.boxUsed = Array.from({ length: this.SIZE }, () => new Set());

        for (let r = 0; r < this.SIZE; r++) {
            for (let c = 0; c < this.SIZE; c++) {
                const v = this.board[r][c];
                if (v !== 0) {
                    this.rowUsed[r].add(v);
                    this.colUsed[c].add(v);
                    this.boxUsed[this.getBoxIndex(r, c)].add(v);
                }
            }
        }
    }

    /**
     * Checks if placing a value at (r, c) is valid according to Sudoku rules.
     */
    isSafe(r, c, v) {
        return (
            !this.rowUsed[r].has(v) &&
            !this.colUsed[c].has(v) &&
            !this.boxUsed[this.getBoxIndex(r, c)].has(v)
        );
    }

    /**
     * Finds the best free cell to fill next (Minimum Remaining Values heuristic).
     */
    getBestFreeCell() {
        let bestCell = -1;
        let minOptions = this.SIZE + 1;

        for (let r = 0; r < this.SIZE; r++) {
            for (let c = 0; c < this.SIZE; c++) {
                if (this.board[r][c] !== 0) continue;

                let options = 0;
                for (let v = 1; v <= this.SIZE; v++) {
                    if (this.isSafe(r, c, v)) options++;
                }

                if (options < minOptions) {
                    minOptions = options;
                    bestCell = r * this.SIZE + c;
                }

                if (minOptions === 1) return bestCell;
            }
        }
        return bestCell;
    }

    /**
     * Recursive backtracking solver.
     */
    solve() {
        const cell = this.getBestFreeCell();
        if (cell === -1) return true; // No more free cells, puzzle solved

        const r = Math.floor(cell / this.SIZE);
        const c = cell % this.SIZE;
        const boxIdx = this.getBoxIndex(r, c);

        for (let v = 1; v <= this.SIZE; v++) {
            if (this.isSafe(r, c, v)) {
                // Place value
                this.board[r][c] = v;
                this.rowUsed[r].add(v);
                this.colUsed[c].add(v);
                this.boxUsed[boxIdx].add(v);

                if (this.solve()) return true;

                // Backtrack
                this.board[r][c] = 0;
                this.rowUsed[r].delete(v);
                this.colUsed[c].delete(v);
                this.boxUsed[boxIdx].delete(v);
            }
        }
        return false;
    }

    /**
     * Writes the solved board back to the DOM.
     */
    writeToPage() {
        const grid = document.querySelector(".sudoku-grid");
        if (!grid) return;
        const cells = grid.querySelectorAll(":scope > div");
        
        cells.forEach(async(cell, index) => {
            const r = Math.floor(index / this.SIZE);
            const c = index % this.SIZE;
            this.writeCell(cell, this.board[r][c]);
            await wait(100);
        });
    }

    /**
     * Helper to write a single cell value using UI interaction simulation.
     */
    writeCell(cell, value) {
        clickElement(cell);
        // Assuming buttons are indexed 0-5 for values 1-6
        const inputButton = document.getElementsByClassName("sudoku-input-button")[value - 1];
        if (inputButton) inputButton.click();
    }
}

// ==========================================
// TANGO SOLVER
// ==========================================

class TangoSolver {
    constructor() {
        this.SIZE = 6;
        this.board = Array.from({ length: this.SIZE }, () => Array(this.SIZE).fill(0));
        this.diffMap = {};  // 'Cross' constraint (neighbors must be different)
        this.equalMap = {}; // '=' constraint (neighbors must be equal)
    }

    /**
     * Helper to add an adjacency constraint to the maps.
     */
    addConstraint(map, key, value) {
        if (!map[key]) {
            map[key] = [];
        }
        map[key].push(value);
    }

    /**
     * Reads the Tango board and constraints from the DOM.
     */
    readBoard() {
        for (let i = 0; i < 36; i++) {
            let cell = document.getElementById(`tango-cell-${i}`);
            if (!cell) continue;

            const r = Math.floor(i / 6);
            const c = i % 6;
            const svgs = cell.querySelectorAll("svg");
            
            // Read initial values (Sun/Moon)
            if (svgs.length > 0) {
                let symbol = svgs[0].getAttribute("aria-label");
                if (symbol === 'Sun') {
                    this.board[r][c] = 1;
                } else if (symbol === 'Moon') {
                    this.board[r][c] = 2;
                }
            }

            // Read constraints (Cross/Equal)
            if (svgs.length > 1) {
                const special1 = svgs[1].getAttribute("aria-label");
                const parent = svgs[1].parentElement;
                const styles = window.getComputedStyle(parent);
                const bottom = styles.bottom; // "0px" implies separate position (e.g. below)
                
                // If bottom is 0px, it's the cell below (index + 6), else it's the cell to right (index + 1)
                // Note: The logic handles mapping current cell `i` to neighbor.
                const neighborIdx = (bottom === "0px") ? i + 6 : i + 1;

                if (special1 === "Cross") {
                    this.addConstraint(this.diffMap, neighborIdx, i);
                } else {
                    this.addConstraint(this.equalMap, neighborIdx, i);
                }
            }
        }
        // Bidirectional constraints for ease of checking? 
        // The original code only added one-way: `addValue(diffMap, neighbor, current)`.
        // Verification checks `diffMap[cellIndex]`. 
        // If `diffMap` key is `neighbor`, then when checking `neighbor`, we look at `current`.
        // It seems correct based on original logic.
    }

    /**
     * Checks if placing a value is valid according to Tango rules.
     * Rules:
     * 1. No more than 3 of same value in row/col.
     * 2. No 3 consecutive same values in row/col.
     * 3. Must satisfy Equal/Diff constraints.
     */
    isSafe(row, col, val) {
        let rowCount = [0, 0];
        let colCount = [0, 0];

        let rowStreak = 0;
        let colStreak = 0;

        let prevRowVal = null;
        let prevColVal = null;

        for (let i = 0; i < 6; i++) {
            // Simulate placement for checking global row/col counts and streaks
            const rVal = (i === col) ? val : this.board[row][i];
            const cVal = (i === row) ? val : this.board[i][col];

            // ---- COUNT RULE (Max 3 of each type per row/col) ----
            if (rVal !== 0) rowCount[rVal - 1]++;
            if (cVal !== 0) colCount[cVal - 1]++;

            if (rowCount[0] > 3 || rowCount[1] > 3 || colCount[0] > 3 || colCount[1] > 3) {
                return false;
            }

            // ---- ROW CONSECUTIVE RULE (Max 2 consecutive) ----
            if (rVal === prevRowVal && rVal !== 0) {
                rowStreak++;
            } else {
                rowStreak = 1;
                prevRowVal = rVal;
            }
            if (rowStreak === 3) return false;

            // ---- COLUMN CONSECUTIVE RULE (Max 2 consecutive) ----
            if (cVal === prevColVal && cVal !== 0) {
                colStreak++;
            } else {
                colStreak = 1;
                prevColVal = cVal;
            }
            if (colStreak === 3) return false;
        }

        let cellIndex = row * 6 + col;

        // ---- EQUAL RULE ----
        if (this.equalMap[cellIndex]) {
            for (let neighbor of this.equalMap[cellIndex]) {
                const nRow = Math.floor(neighbor / 6);
                const nCol = neighbor % 6;
                const nVal = this.board[nRow][nCol];
                if (nVal !== 0 && nVal !== val) return false;
            }
        }

        // ---- DIFFERENCE RULE ----
        if (this.diffMap[cellIndex]) {
            for (let neighbor of this.diffMap[cellIndex]) {
                const nRow = Math.floor(neighbor / 6);
                const nCol = neighbor % 6;
                const nVal = this.board[nRow][nCol];
                if (nVal !== 0 && nVal === val) return false;
            }
        }

        return true;
    }

    /**
     * Finds the next empty cell on the board.
     */
    getFreeCell() {
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 6; c++) {
                if (this.board[r][c] === 0) return r * 6 + c;
            }
        }
        return -1;
    }

    /**
     * Recursive backtracking solver.
     */
    solve() {
        const cell = this.getFreeCell();
        if (cell === -1) return true;

        const r = Math.floor(cell / 6);
        const c = cell % 6;

        for (let v = 1; v <= 2; v++) { // Symbols are 1 (Sun) and 2 (Moon)
            if (this.isSafe(r, c, v)) {
                this.board[r][c] = v;
                if (this.solve()) return true;
                this.board[r][c] = 0; // Backtrack
            }
        }
        return false;
    }

    /**
     * Writes the solved board back to the DOM.
     */
    async writeToPage() {
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 6; c++) {
                let val = this.board[r][c];
                // Clicking logic: 0 clicks = empty, 1 click = Sun (1), 2 clicks = Moon (2)?
                // Original code: loop `val` times.
                // If val is 1, click once. If val is 2, click twice.
                for (let i = 0; i < val; i++) {
                    clickElement(document.getElementById(`tango-cell-${r * 6 + c}`));
                    await wait(100);
                }
            }
        }
    }
}

// ==========================================
// ZIP SOLVER
// ==========================================

class ZipSolver {
    constructor() {
        this.SIZE = 7;
        this.maxVal = 1;
        this.visited = new Set();
        this.startRow = 0;
        this.startCol = 0;
        this.blockers = {};
    }

    hasAfterStyle(el) {
        const after = window.getComputedStyle(el, "::after");
        return after.content !== "none";
    }

    getAfterStyle(el) {
        const afterStyles = window.getComputedStyle(el, "::after");
        return afterStyles;
    }


    /**
     * Reads the board from the DOM.
     */
    readBoard() {
        const grid = document.querySelector('[data-testid="interactive-grid"]');
        const primaryDivs = grid.querySelectorAll(":scope > div");
        this.SIZE = Math.sqrt(primaryDivs.length);
        this.board = Array.from({ length: this.SIZE }, () => Array(this.SIZE).fill(0));
        primaryDivs.forEach((div, index) => {
            const row = Math.floor(index / this.SIZE);
            const col = index % this.SIZE;
            const secondaryDivs = div.querySelectorAll("div");
            if(secondaryDivs.length > 1) {
              let val = parseInt(secondaryDivs[1].textContent);
              if(!isNaN(val)) {
                this.board[row][col] = val;
                this.maxVal = Math.max(this.maxVal, val);
                if(val == 1) {
                  this.startRow = row;
                  this.startCol = col;
                }
              }
            }

            secondaryDivs.forEach((innerDiv, innerIndex) => {
                if(this.hasAfterStyle(innerDiv)) {
                    const afterStyles = this.getAfterStyle(innerDiv);
                    const bottom = afterStyles.borderBottomWidth;
                    const right = afterStyles.borderRightWidth;
                    if(bottom != "0px") {
                        this.blockers["bottom" + index] = true;
                        this.blockers["top" + (index + this.SIZE)] = true;
                    }
                    if(right != "0px") {
                        this.blockers["right" + index] = true;
                        this.blockers["left" + (index + 1)] = true;
                    }
                }
            });
        });
        this.visited.add(this.startRow * this.SIZE + this.startCol);
        // console.log(this.board);
        // console.log(this.blockers);
    }

    /**
     * Checks if a cell is safe to visit.
     */
    isSafe(row, col) {
        if(row >= this.SIZE || col >= this.SIZE || row < 0 || col < 0) return false;
        let cellIndex = row * this.SIZE + col;
        if(this.visited.has(cellIndex)) return false;
        return true;
    }

     /**
     * Recursive backtracking solver.
     */
    solve(row = this.startRow, col = this.startCol, val = 2) {

        if(this.visited.size == this.SIZE * this.SIZE) return true;

        let dx = [1, -1, 0, 0];
        let dy = [0, 0, 1, -1];
        for(let i = 0; i < 4; i++) {
            let newRow = row + dx[i];
            let newCol = col + dy[i];
            let nextFound = false;
            if(i == 0 && this.blockers["top" + (newRow * this.SIZE + newCol)]) continue;
            if(i == 1 && this.blockers["bottom" + (newRow * this.SIZE + newCol)]) continue;
            if(i == 2 && this.blockers["left" + (newRow * this.SIZE + newCol)]) continue;
            if(i == 3 && this.blockers["right" + (newRow * this.SIZE + newCol)]) continue;
            if(this.isSafe(newRow, newCol)) {
                this.visited.add(newRow * this.SIZE + newCol);
                if(this.board[newRow][newCol] != 0) {
                  if(this.board[newRow][newCol] != val) {
                    this.visited.delete(newRow * this.SIZE + newCol);
                    continue;
                  } else {
                    nextFound = true;
                  }
                }
                if(this.solve(newRow, newCol, nextFound ? val + 1 : val)) return true;
                this.visited.delete(newRow * this.SIZE + newCol);
            }
        }
        return false;
    }

    /**
     * Writes the solved board back to the DOM.
     */
    async writeToPage() {
          const grid = document.querySelector('[data-testid="interactive-grid"]');
          const primaryDivs = grid.querySelectorAll(":scope > div");
          const path = [...this.visited];

          for (const cellIndex of path) {
            clickElement(primaryDivs[cellIndex]);
            await wait(100);
          }
      }
}

// ==========================================
// QUEENS SOLVER
// ==========================================
class QueensSolver {

    constructor() {
        this.SIZE = 9;
        this.colorMap = {};
        this.colorIndex = 0;
        this.solution = new Set();
    }

    readBoard() {
        const grid = document.querySelector('[data-testid="interactive-grid"]');
        const primaryDivs = grid.querySelectorAll(":scope > div");
        this.SIZE = Math.sqrt(primaryDivs.length);
        this.rows = Array(this.SIZE).fill(false);
        this.cols = Array(this.SIZE).fill(false);
        this.board = Array.from({ length: this.SIZE }, () => Array(this.SIZE).fill(0));
        primaryDivs.forEach((div, index) => {
            const row = Math.floor(index / this.SIZE);
            const col = index % this.SIZE;
            const color = this.getCellColor(div);
            if(color) {
                if(color in this.colorMap) {
                    this.board[row][col] = this.colorMap[color];
                } else {
                    this.colorMap[color] = this.colorIndex;
                    this.board[row][col] = this.colorIndex;
                    this.colorIndex++;
                }
            }
        });
        this.colors = Array(this.colorIndex).fill(false);
        console.log(this.board);
        console.log(this.colorMap);
    }

    getCellColor(element) {
        const aria = element.getAttribute("aria-label");
        if (!aria) return null;

        const match = aria.match(/color\s+([^,]+)/i);
        return match ? match[1].trim() : null;
    }

    isSafe(row, col) {
        if(this.rows[row] || this.cols[col] || this.colors[this.board[row][col]]) return false;
        let prevRow = row - 1;
        let prevCol1 = col - 1;
        let prevCol2 = col + 1;
        let prevInd1 = prevRow * this.SIZE + prevCol1;
        let prevInd2 = prevRow * this.SIZE + prevCol2;
        if(this.solution.has(prevInd1) || this.solution.has(prevInd2)) return false;
        return true;
    }

    solve(row = 0) {
        if(row == this.SIZE) return true;
        for(let c=0;c<this.SIZE;c++) {
            if(this.isSafe(row, c)) {
                this.rows[row] = true;
                this.cols[c] = true;
                this.colors[this.board[row][c]] = true;
                this.solution.add(row * this.SIZE + c);
                if(this.solve(row+1)) return true;
                this.rows[row] = false;
                this.cols[c] = false;
                this.colors[this.board[row][c]] = false;
                this.solution.delete(row * this.SIZE + c);
            }
        }
        return false;
    }

    async writeToPage() {
        const grid = document.querySelector('[data-testid="interactive-grid"]');
        const primaryDivs = grid.querySelectorAll(":scope > div");
        const path = [...this.solution];

        for (const cellIndex of path) {
            clickElement(primaryDivs[cellIndex]);
            await wait(100);
            clickElement(primaryDivs[cellIndex]);
            await wait(100);
        }
    }
}
    


// ==========================================
// MAIN LISTENER
// ==========================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "SOLVE_SUDOKU") {
        console.log("Solving Sudoku...");
        const solver = new SudokuSolver();
        solver.readBoard();
        
        if (solver.solve()) {
            console.log("Solved Sudoku Board:", solver.board);
            solver.writeToPage();
            sendResponse({ success: true });
        } else {
            console.log("Sudoku is impossible");
            sendResponse({ success: false });
        }
    }
    else if(message.action === "SOLVE_ZIP") {
        console.log("Solving Zip...");
        const solver = new ZipSolver();
        solver.readBoard();
        if (solver.solve()) {
            console.log("Solved Zip Path:", solver.visited);
            solver.writeToPage();
            sendResponse({ success: true });
        } else {
            console.log("Zip is impossible");
            sendResponse({ success: false });
        }
    }
    else if(message.action === "SOLVE_QUEENS") {
        console.log("Solving Queens...");
        const solver = new QueensSolver();
        solver.readBoard();
        if(solver.solve()) {
            console.log("Solved Queens Solution:", solver.solution);
            solver.writeToPage();
            sendResponse({ success: true });
        } else {
            console.log("Queens is impossible");
            sendResponse({ success: false });
        }
    }
    else {
        // Assuming default or other action is Tango
        console.log("Solving Tango...");
        const solver = new TangoSolver();
        solver.readBoard();
        
        if (solver.solve()) {
            console.log("Solved Tango Board:", solver.board);
            solver.writeToPage();
            sendResponse({ success: true });
        } else {
             console.log("Tango is impossible");
             sendResponse({ success: false });
        }
    }
});

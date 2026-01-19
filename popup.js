// document.getElementById("btn").addEventListener("click", () => {
//   alert("Chrome Extension works!");
// });

const solveBtn = document.getElementById("solveBtn");
const solveTangoBtn = document.getElementById("solveTango");
const solveZipBtn = document.getElementById("solveZip");
const solveQueensBtn = document.getElementById("solveQueens");
const puzzleStatus = document.getElementById("status");

solveBtn.addEventListener("click", () => {
  puzzleStatus.textContent = "Loading...";
  chrome.tabs.query(
    { active: true, currentWindow: true },
    (tabs) => {
      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: "SOLVE_SUDOKU" },
        (response) => {
            if (chrome.runtime.lastError) {
                puzzleStatus.textContent = "Content script not found";
                return;
            }

            puzzleStatus.textContent = response?.success
                ? "Solved successfully ✅"
                : "Failed to solve ❌";
        }
      );
    }
  );
});

solveTangoBtn.addEventListener("click", () => {
  chrome.tabs.query(
    { active: true, currentWindow: true },
    (tabs) => {
      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: "SOLVE_TANGO" },
        (response) => {
            if (chrome.runtime.lastError) {
                puzzleStatus.textContent = "Content script not found";
                return;
            }

            puzzleStatus.textContent = response?.success
                ? "Solved successfully ✅"
                : "Failed to solve ❌";
        }
      );
    }
  );
});

solveZipBtn.addEventListener("click", () => {
  puzzleStatus.textContent = "Loading...";
  chrome.tabs.query(
    { active: true, currentWindow: true },
    (tabs) => {
      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: "SOLVE_ZIP" },
        (response) => {
            if (chrome.runtime.lastError) {
                puzzleStatus.textContent = "Content script not found";
                return;
            }

            puzzleStatus.textContent = response?.success
                ? "Solved successfully ✅"
                : "Failed to solve ❌";
        }
      );
    }
  );
});

solveQueensBtn.addEventListener("click", () => {
  puzzleStatus.textContent = "Loading...";
  chrome.tabs.query(
    { active: true, currentWindow: true },
    (tabs) => {
      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: "SOLVE_QUEENS" },
        (response) => {
            if (chrome.runtime.lastError) {
                puzzleStatus.textContent = "Content script not found";
                return;
            }

            puzzleStatus.textContent = response?.success
                ? "Solved successfully ✅"
                : "Failed to solve ❌";
        }
      );
    }
  );
});



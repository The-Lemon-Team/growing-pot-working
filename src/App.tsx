import { useMemo, useState } from "react";

type Plant = {
  id: string;
  name: string;
  variety: string;
  notes: string;
  color: string;
};

type Board = {
  id: string;
  name: string;
  rows: number;
  cols: number;
  plants: Record<string, Plant>;
  cellPlants: Record<string, string | null>;
};

type AppState = {
  version: 2;
  boards: Board[];
};

type AppStateV1 = {
  version: 1;
  boards: Array<{
    id: string;
    name: string;
    rows: number;
    cols: number;
    plants: Record<string, Omit<Plant, "color"> | null>;
  }>;
};

function cellKey(row: number, col: number) {
  return `${row}:${col}`;
}

function createId() {
  return String(Date.now()) + "-" + Math.random().toString(16).slice(2);
}

const FLAT_COLORS = [
  "#1abc9c",
  "#2ecc71",
  "#3498db",
  "#9b59b6",
  "#e67e22",
  "#e74c3c",
  "#f1c40f",
  "#34495e",
  "#16a085",
  "#27ae60",
  "#2980b9",
  "#8e44ad",
  "#d35400",
  "#c0392b",
  "#f39c12",
  "#2c3e50",
];

function createBoard(params: {
  name: string;
  rows: number;
  cols: number;
}): Board {
  return {
    id: createId(),
    name: params.name,
    rows: params.rows,
    cols: params.cols,
    plants: {},
    cellPlants: {},
  };
}

function clampSize(n: number) {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(200, Math.floor(n)));
}

export function App() {
  const [state, setState] = useState<AppState>(() => ({
    version: 2,
    boards: [createBoard({ name: "Board 7x14", rows: 7, cols: 14 })],
  }));

  const [activeBoardId, setActiveBoardId] = useState<string>(
    () => state.boards[0]?.id ?? "",
  );
  const activeBoard = useMemo(
    () => state.boards.find((b) => b.id === activeBoardId) ?? null,
    [state.boards, activeBoardId],
  );

  const [newBoardName, setNewBoardName] = useState("");
  const [newRows, setNewRows] = useState(7);
  const [newCols, setNewCols] = useState(14);

  const [selected, setSelected] = useState<Record<string, true>>({});
  const selectedCount = useMemo(() => Object.keys(selected).length, [selected]);

  const [plantName, setPlantName] = useState("");
  const [plantVariety, setPlantVariety] = useState("");
  const [plantNotes, setPlantNotes] = useState("");
  const [plantColor, setPlantColor] = useState(FLAT_COLORS[0] ?? "#3498db");

  const [cellMenu, setCellMenu] = useState<null | {
    key: string;
    plantId: string;
  }>(null);

  const [focusedPlantId, setFocusedPlantId] = useState<string | null>(null);

  const [jsonDraft, setJsonDraft] = useState("");

  function selectBoard(nextId: string) {
    setActiveBoardId(nextId);
    clearSelection();
    setFocusedPlantId(null);
  }

  function clearSelection() {
    setSelected({});
  }

  function closeCellMenu() {
    setCellMenu(null);
  }

  const activeBoardPlantStats = useMemo(() => {
    if (!activeBoard) return [] as Array<{ plant: Plant; cells: number }>;
    const counts = new Map<string, number>();
    for (const plantId of Object.values(activeBoard.cellPlants)) {
      if (!plantId) continue;
      counts.set(plantId, (counts.get(plantId) ?? 0) + 1);
    }
    return Object.values(activeBoard.plants)
      .map((plant) => ({ plant, cells: counts.get(plant.id) ?? 0 }))
      .sort(
        (a, b) => b.cells - a.cells || a.plant.name.localeCompare(b.plant.name),
      );
  }, [activeBoard]);

  function toggleCell(k: string) {
    if (!activeBoard) return;

    const occupiedPlantId = activeBoard.cellPlants[k] ?? null;
    if (occupiedPlantId) {
      setCellMenu({ key: k, plantId: occupiedPlantId });
      setFocusedPlantId(occupiedPlantId);
      return;
    }

    closeCellMenu();
    setSelected((prev) => {
      const next = { ...prev };
      if (next[k]) delete next[k];
      else next[k] = true;
      return next;
    });
  }

  const hasSelectionConflict = useMemo(() => {
    if (!activeBoard) return false;
    for (const k of Object.keys(selected)) {
      if (activeBoard.cellPlants[k]) return true;
    }
    return false;
  }, [activeBoard, selected]);

  function setPlantOnSelection() {
    if (!activeBoard) return;
    const name = plantName.trim();
    if (!name) return;
    if (Object.keys(selected).length === 0) return;

    const variety = plantVariety.trim();
    const notes = plantNotes.trim();
    const color = plantColor;
    const plantId = createId();

    for (const k of Object.keys(selected)) {
      if (activeBoard.cellPlants[k]) {
        alert("Some selected cells are already occupied");
        return;
      }
    }

    setState((prev) => {
      const boards = prev.boards.map((b) => {
        if (b.id !== activeBoard.id) return b;
        const plants = { ...b.plants };
        const cellPlants = { ...b.cellPlants };

        plants[plantId] = {
          id: plantId,
          name,
          variety,
          notes,
          color,
        };
        for (const k of Object.keys(selected)) {
          cellPlants[k] = plantId;
        }
        return { ...b, plants, cellPlants };
      });
      return { ...prev, boards };
    });

    clearSelection();
    closeCellMenu();
    setFocusedPlantId(plantId);
  }

  function clearPlantsOnSelection() {
    if (!activeBoard) return;
    setState((prev) => {
      const boards = prev.boards.map((b) => {
        if (b.id !== activeBoard.id) return b;
        const cellPlants = { ...b.cellPlants };
        for (const k of Object.keys(selected)) {
          cellPlants[k] = null;
        }

        const used = new Set(
          Object.values(cellPlants).filter(Boolean) as string[],
        );
        const plants = Object.fromEntries(
          Object.entries(b.plants).filter(([id]) => used.has(id)),
        ) as Record<string, Plant>;

        return { ...b, plants, cellPlants };
      });
      return { ...prev, boards };
    });

    clearSelection();
    closeCellMenu();
  }

  function clearSingleCell(k: string) {
    if (!activeBoard) return;
    setState((prev) => {
      const boards = prev.boards.map((b) => {
        if (b.id !== activeBoard.id) return b;
        const cellPlants = { ...b.cellPlants, [k]: null };
        const used = new Set(
          Object.values(cellPlants).filter(Boolean) as string[],
        );
        const plants = Object.fromEntries(
          Object.entries(b.plants).filter(([id]) => used.has(id)),
        ) as Record<string, Plant>;
        return { ...b, plants, cellPlants };
      });
      return { ...prev, boards };
    });
  }

  function replaceSingleCell(k: string) {
    clearSingleCell(k);
    closeCellMenu();
    setSelected({ [k]: true });
  }

  function updatePlantColor(plantId: string, color: string) {
    if (!activeBoard) return;
    setState((prev) => {
      const boards = prev.boards.map((b) => {
        if (b.id !== activeBoard.id) return b;
        const plant = b.plants[plantId];
        if (!plant) return b;
        return {
          ...b,
          plants: {
            ...b.plants,
            [plantId]: {
              ...plant,
              color,
            },
          },
        };
      });
      return { ...prev, boards };
    });
  }

  function createNewBoard() {
    const rows = clampSize(newRows);
    const cols = clampSize(newCols);
    const name = newBoardName.trim() || `Board ${rows}x${cols}`;
    const board = createBoard({ name, rows, cols });

    setState((prev) => ({ ...prev, boards: [board, ...prev.boards] }));
    setActiveBoardId(board.id);
    setNewBoardName("");
    clearSelection();
  }

  function exportJson() {
    const json = JSON.stringify(state, null, 2);
    setJsonDraft(json);
  }

  function downloadJson() {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "growing-boards.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJson() {
    const raw = jsonDraft.trim();
    if (!raw) return;

    const parsed = JSON.parse(raw) as AppState | AppStateV1;
    if (!parsed || !Array.isArray((parsed as any).boards)) {
      throw new Error("Invalid JSON format");
    }

    const nextState: AppState =
      (parsed as any).version === 2
        ? (parsed as AppState)
        : ((): AppState => {
            if ((parsed as any).version !== 1) {
              throw new Error("Invalid JSON format");
            }
            const v1 = parsed as AppStateV1;
            return {
              version: 2,
              boards: v1.boards.map((b) => {
                const plants: Record<string, Plant> = {};
                const cellPlants: Record<string, string | null> = {};
                for (const [k, p] of Object.entries(b.plants ?? {})) {
                  if (!p) {
                    cellPlants[k] = null;
                    continue;
                  }
                  const plantId = (p as any).id
                    ? String((p as any).id)
                    : createId();
                  if (!plants[plantId]) {
                    plants[plantId] = {
                      id: plantId,
                      name: p.name,
                      variety: p.variety,
                      notes: p.notes,
                      color: FLAT_COLORS[0] ?? "#3498db",
                    };
                  }
                  cellPlants[k] = plantId;
                }
                return {
                  id: b.id,
                  name: b.name,
                  rows: b.rows,
                  cols: b.cols,
                  plants,
                  cellPlants,
                };
              }),
            };
          })();

    setState(nextState);
    setActiveBoardId(nextState.boards[0]?.id ?? "");
    clearSelection();
  }

  return (
    <div className="gp-shell">
      <header className="gp-topbar">
        <div className="gp-title">Growing Boards</div>
        <div className="gp-topbar-actions">
          <button className="gp-btn" type="button" onClick={exportJson}>
            Export all boards
          </button>
          <button className="gp-btn" type="button" onClick={downloadJson}>
            Download all boards JSON
          </button>
        </div>
      </header>

      <div className="gp-layout">
        <aside className="gp-sidebar">
          <div className="gp-card">
            <div className="gp-card-title">Boards</div>
            <div className="gp-field">
              <label className="gp-label">Active board</label>
              <select
                className="gp-input"
                value={activeBoardId}
                onChange={(e) => selectBoard(e.target.value)}
              >
                {state.boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.rows}x{b.cols})
                  </option>
                ))}
              </select>
            </div>
            <div className="gp-board-list">
              {state.boards.map((b) => (
                <button
                  key={b.id}
                  className={
                    b.id === activeBoardId
                      ? "gp-board-item gp-board-item--active"
                      : "gp-board-item"
                  }
                  type="button"
                  onClick={() => selectBoard(b.id)}
                >
                  <div className="gp-board-item-name">{b.name}</div>
                  <div className="gp-board-item-sub">
                    {b.rows}x{b.cols}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="gp-card">
            <div className="gp-card-title">Create board</div>
            <div className="gp-field">
              <label className="gp-label">Name</label>
              <input
                className="gp-input"
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                placeholder="Board 7x14"
              />
            </div>
            <div className="gp-field-row">
              <div className="gp-field">
                <label className="gp-label">Rows</label>
                <input
                  className="gp-input"
                  type="number"
                  min={1}
                  max={200}
                  value={newRows}
                  onChange={(e) => setNewRows(Number(e.target.value))}
                />
              </div>
              <div className="gp-field">
                <label className="gp-label">Cols</label>
                <input
                  className="gp-input"
                  type="number"
                  min={1}
                  max={200}
                  value={newCols}
                  onChange={(e) => setNewCols(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="gp-btn-row">
              <button
                className="gp-btn"
                type="button"
                onClick={() => {
                  setNewRows(7);
                  setNewCols(14);
                }}
              >
                Preset 7x14
              </button>
              <button
                className="gp-btn gp-btn--primary"
                type="button"
                onClick={createNewBoard}
              >
                Create
              </button>
            </div>
          </div>

          <div className="gp-card">
            <div className="gp-card-title">Import JSON</div>
            <textarea
              className="gp-textarea"
              value={jsonDraft}
              onChange={(e) => setJsonDraft(e.target.value)}
              placeholder="Paste exported JSON here"
              rows={10}
            />
            <div className="gp-btn-row">
              <button
                className="gp-btn gp-btn--primary"
                type="button"
                onClick={() => {
                  try {
                    importJson();
                  } catch (e) {
                    alert(e instanceof Error ? e.message : "Import failed");
                  }
                }}
              >
                Import
              </button>
            </div>
          </div>
        </aside>

        <main className="gp-main">
          <div className="gp-canvas">
            {activeBoard ? (
              <>
                <div className="gp-board-header">
                  <div className="gp-board-h1">{activeBoard.name}</div>
                  <div className="gp-board-meta">
                    {activeBoard.rows}x{activeBoard.cols}
                  </div>
                </div>

                <div
                  className="gp-grid"
                  style={{
                    gridTemplateColumns: `repeat(${activeBoard.cols}, minmax(24px, 1fr))`,
                  }}
                >
                  {Array.from({ length: activeBoard.rows }).flatMap((_, r) =>
                    Array.from({ length: activeBoard.cols }).map((__, c) => {
                      const k = cellKey(r, c);
                      const plantId = activeBoard.cellPlants[k] ?? null;
                      const p = plantId ? activeBoard.plants[plantId] : null;
                      const isSelected = !!selected[k];
                      const isFocused =
                        !!focusedPlantId && plantId === focusedPlantId;
                      const isDimmed =
                        !!focusedPlantId && plantId !== focusedPlantId;
                      return (
                        <button
                          key={k}
                          type="button"
                          className={
                            isSelected
                              ? "gp-cell gp-cell--selected"
                              : p
                                ? "gp-cell gp-cell--filled"
                                : "gp-cell"
                          }
                          onClick={() => toggleCell(k)}
                          title={
                            p
                              ? `${p.name}${p.variety ? ` (${p.variety})` : ""}`
                              : "Empty"
                          }
                          style={
                            p
                              ? ({
                                  background: `color-mix(in oklab, ${p.color} 20%, var(--bg))`,
                                  borderColor: `color-mix(in oklab, ${p.color} 55%, var(--border))`,
                                  opacity: isDimmed ? 0.7 : 1,
                                  filter: isDimmed
                                    ? "grayscale(0.15) saturate(0.85)"
                                    : undefined,
                                  boxShadow: isFocused
                                    ? `0 0 0 3px color-mix(in oklab, ${p.color} 25%, transparent)`
                                    : undefined,
                                } as any)
                              : isDimmed
                                ? ({ opacity: 0.55 } as any)
                                : undefined
                          }
                        >
                          <span className="gp-cell-dot" />
                        </button>
                      );
                    }),
                  )}
                </div>

                <div className="gp-actions">
                  <div className="gp-actions-left">
                    <div className="gp-actions-count">
                      {selectedCount} cells selected
                    </div>
                  </div>
                  <div className="gp-actions-right">
                    <input
                      className="gp-input gp-input--small"
                      value={plantName}
                      onChange={(e) => setPlantName(e.target.value)}
                      placeholder="Plant name"
                    />
                    <input
                      className="gp-input gp-input--small"
                      value={plantVariety}
                      onChange={(e) => setPlantVariety(e.target.value)}
                      placeholder="Variety"
                    />
                    <input
                      className="gp-input gp-input--small"
                      value={plantNotes}
                      onChange={(e) => setPlantNotes(e.target.value)}
                      placeholder="Notes"
                    />
                    <div
                      className="gp-colors"
                      role="list"
                      aria-label="Plant color"
                    >
                      {FLAT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={
                            c === plantColor
                              ? "gp-color gp-color--active"
                              : "gp-color"
                          }
                          style={{ background: c }}
                          onClick={() => setPlantColor(c)}
                          title={c}
                        />
                      ))}
                    </div>
                    <button
                      className="gp-btn gp-btn--primary"
                      type="button"
                      disabled={
                        selectedCount === 0 ||
                        !plantName.trim() ||
                        hasSelectionConflict
                      }
                      onClick={setPlantOnSelection}
                    >
                      Plant selected
                    </button>
                    <button
                      className="gp-btn"
                      type="button"
                      disabled={selectedCount === 0}
                      onClick={clearPlantsOnSelection}
                    >
                      Clear plants
                    </button>
                    <button
                      className="gp-btn"
                      type="button"
                      disabled={selectedCount === 0}
                      onClick={clearSelection}
                    >
                      Clear selection
                    </button>
                  </div>
                </div>

                <div className="gp-plants">
                  <div className="gp-plants-title">
                    Plants on this board
                    {focusedPlantId ? (
                      <button
                        className="gp-link"
                        type="button"
                        onClick={() => setFocusedPlantId(null)}
                      >
                        Clear highlight
                      </button>
                    ) : null}
                  </div>
                  {activeBoardPlantStats.length ? (
                    <div className="gp-plantlist">
                      {activeBoardPlantStats.map(({ plant, cells }) => (
                        <button
                          key={plant.id}
                          type="button"
                          className={
                            plant.id === focusedPlantId
                              ? "gp-plant gp-plant--active"
                              : "gp-plant"
                          }
                          onClick={() =>
                            setFocusedPlantId((prev) =>
                              prev === plant.id ? null : plant.id,
                            )
                          }
                          title="Highlight cells"
                        >
                          <span
                            className="gp-plant-swatch"
                            style={{ background: plant.color }}
                          />
                          <span className="gp-plant-name">{plant.name}</span>
                          <span className="gp-plant-meta">
                            {cells} cells
                            {plant.id === focusedPlantId ? (
                              <span className="gp-plant-edit">
                                <span className="gp-plant-edit-label">
                                  Color
                                </span>
                                <span
                                  className="gp-colors gp-colors--small"
                                  role="list"
                                  aria-label="Plant color"
                                >
                                  {FLAT_COLORS.map((c) => (
                                    <button
                                      key={c}
                                      type="button"
                                      className={
                                        c === plant.color
                                          ? "gp-color gp-color--active"
                                          : "gp-color"
                                      }
                                      style={{ background: c }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        updatePlantColor(plant.id, c);
                                      }}
                                      title={c}
                                    />
                                  ))}
                                </span>
                              </span>
                            ) : null}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="gp-plants-empty">No plants yet</div>
                  )}
                </div>

                {cellMenu && activeBoard ? (
                  <div
                    className="gp-cellmenu"
                    role="dialog"
                    aria-label="Cell menu"
                  >
                    <div className="gp-cellmenu-title">Cell actions</div>
                    <div className="gp-cellmenu-sub">
                      {(() => {
                        const p = activeBoard.plants[cellMenu.plantId];
                        if (!p) return "Occupied";
                        return `${p.name}${p.variety ? ` (${p.variety})` : ""}`;
                      })()}
                    </div>
                    <div className="gp-btn-row">
                      <button
                        className="gp-btn gp-btn--primary"
                        type="button"
                        onClick={() => replaceSingleCell(cellMenu.key)}
                      >
                        Replace
                      </button>
                      <button
                        className="gp-btn"
                        type="button"
                        onClick={() => {
                          clearSingleCell(cellMenu.key);
                          closeCellMenu();
                        }}
                      >
                        Delete
                      </button>
                      <button
                        className="gp-btn"
                        type="button"
                        onClick={closeCellMenu}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="gp-empty">Create a board to start</div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

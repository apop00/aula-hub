import React, { useRef, useState, useEffect } from 'react';
import {
  Plus,
  Link2,
  Trash2,
  LayoutGrid,
  Save,
  X,
  Check,
  MousePointer2,
} from 'lucide-react';

const NODE_COLORS = [
  '#4F46E5', // Indigo
  '#059669', // Emerald
  '#D97706', // Amber
  '#E11D48', // Rose
  '#7C3AED', // Violet
  '#0284C7', // Sky
  '#334155', // Slate
];

const DEFAULT_MAP = {
  nodes: [
    { id: 'n1', label: 'Concetto Principale', x: 290, y: 50, color: '#4F46E5' },
    { id: 'n2', label: 'Sotto-concetto A', x: 130, y: 190, color: '#059669' },
    { id: 'n3', label: 'Sotto-concetto B', x: 450, y: 190, color: '#D97706' },
  ],
  edges: [
    { id: 'e1', from: 'n1', to: 'n2', label: 'include' },
    { id: 'e2', from: 'n1', to: 'n3', label: 'si collega a' },
  ],
};

export default function ConceptMapEditor({
  initialData,
  onChange,
  onSave,
  readOnly = false,
  saving = false,
  height = 440,
}) {
  const [nodes, setNodes] = useState(() =>
    initialData?.nodes ? initialData.nodes : DEFAULT_MAP.nodes
  );
  const [edges, setEdges] = useState(() =>
    initialData?.edges ? initialData.edges : DEFAULT_MAP.edges
  );

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState(null);
  const [pendingEdgeLabel, setPendingEdgeLabel] = useState('');
  const [editingLabel, setEditingLabel] = useState('');

  const canvasRef = useRef(null);
  const dragRef = useRef(null);

  // Sync if initialData changes from parent (e.g. switching topic/student)
  useEffect(() => {
    if (initialData?.nodes) {
      setNodes(initialData.nodes);
      setEdges(initialData.edges || []);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
    }
  }, [initialData]);

  // Notify parent on changes
  useEffect(() => {
    if (onChange) {
      onChange({ nodes, edges });
    }
  }, [nodes, edges]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) || null;

  useEffect(() => {
    if (selectedNode) setEditingLabel(selectedNode.label);
  }, [selectedNodeId]);

  const handlePointerDownNode = (e, node) => {
    e.stopPropagation();
    if (connectMode && !readOnly) {
      if (!connectFromId) {
        setConnectFromId(node.id);
      } else if (connectFromId !== node.id) {
        const exists = edges.some(
          (ed) => ed.from === connectFromId && ed.to === node.id
        );
        if (!exists) {
          const newEdge = {
            id: `e_${Date.now()}`,
            from: connectFromId,
            to: node.id,
            label: pendingEdgeLabel.trim() || 'collega',
          };
          setEdges((prev) => [...prev, newEdge]);
          setSelectedEdgeId(newEdge.id);
          setSelectedNodeId(null);
        }
        setConnectFromId(null);
        setConnectMode(false);
        setPendingEdgeLabel('');
      }
      return;
    }

    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);

    if (readOnly) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragRef.current = {
      id: node.id,
      offsetX: e.clientX - rect.left - node.x,
      offsetY: e.clientY - rect.top - node.y,
    };

    const handleMove = (moveEvent) => {
      if (!dragRef.current || !canvasRef.current) return;
      const r = canvasRef.current.getBoundingClientRect();
      const nx = Math.max(12, Math.min(r.width - 170, moveEvent.clientX - r.left - dragRef.current.offsetX));
      const ny = Math.max(12, Math.min(r.height - 56, moveEvent.clientY - r.top - dragRef.current.offsetY));
      setNodes((prev) =>
        prev.map((n) => (n.id === dragRef.current.id ? { ...n, x: Math.round(nx), y: Math.round(ny) } : n))
      );
    };

    const handleUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const addNode = () => {
    const id = `n_${Date.now()}`;
    const count = nodes.length;
    const x = 60 + ((count * 155) % 520);
    const y = 60 + Math.floor(count / 3) * 110;
    const color = NODE_COLORS[count % NODE_COLORS.length];
    const newNode = { id, label: `Nuovo concetto ${count + 1}`, x, y, color };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setEditingLabel(newNode.label);
  };

  const updateSelectedNode = (patch) => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)));
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
    setEdges((prev) => prev.filter((e) => e.from !== selectedNodeId && e.to !== selectedNodeId));
    setSelectedNodeId(null);
  };

  const updateSelectedEdgeLabel = (label) => {
    if (!selectedEdgeId) return;
    setEdges((prev) => prev.map((e) => (e.id === selectedEdgeId ? { ...e, label } : e)));
  };

  const deleteSelectedEdge = () => {
    if (!selectedEdgeId) return;
    setEdges((prev) => prev.filter((e) => e.id !== selectedEdgeId));
    setSelectedEdgeId(null);
  };

  const autoLayout = () => {
    const cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(nodes.length))));
    setNodes((prev) =>
      prev.map((n, idx) => ({
        ...n,
        x: 45 + (idx % cols) * 195,
        y: 45 + Math.floor(idx / cols) * 125,
      }))
    );
  };

  const getNodeCenter = (node) => ({
    cx: node.x + 82,
    cy: node.y + 24,
  });

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
      {/* Toolbar */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addNode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Aggiungi nodo
            </button>

            <button
              type="button"
              onClick={() => {
                setConnectMode((v) => !v);
                setConnectFromId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                connectMode
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              {connectMode
                ? connectFromId
                  ? 'Clicca il nodo di destinazione'
                  : 'Clicca il nodo di partenza'
                : 'Collega nodi'}
            </button>

            <button
              type="button"
              onClick={autoLayout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-200 text-xs font-medium hover:bg-slate-100 transition cursor-pointer"
              title="Disponi automaticamente i nodi"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Ordina
            </button>
          </div>

          {onSave && (
            <button
              type="button"
              disabled={saving}
              onClick={() => onSave({ nodes, edges })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Salvataggio...' : 'Salva mappa'}
            </button>
          )}
        </div>
      )}

      {/* Contextual inspector bar */}
      {!readOnly && (selectedNode || selectedEdge || connectMode) && (
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 bg-indigo-50/60 border-b border-indigo-100 text-xs">
          {connectMode ? (
            <div className="flex items-center gap-2 text-amber-900">
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>
                {connectFromId
                  ? 'Ora clicca sul secondo nodo per creare la freccia.'
                  : 'Seleziona il nodo di partenza del collegamento.'}
              </span>
              <input
                type="text"
                value={pendingEdgeLabel}
                onChange={(e) => setPendingEdgeLabel(e.target.value)}
                placeholder="Etichetta freccia (es. causa, include)"
                className="px-2 py-1 rounded border border-amber-300 bg-white text-slate-800 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="button"
                onClick={() => {
                  setConnectMode(false);
                  setConnectFromId(null);
                }}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : selectedNode ? (
            <>
              <span className="font-semibold text-slate-600">Nodo:</span>
              <input
                type="text"
                value={editingLabel}
                onChange={(e) => {
                  setEditingLabel(e.target.value);
                  updateSelectedNode({ label: e.target.value });
                }}
                className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-800 text-xs w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Testo del concetto..."
              />
              <div className="flex items-center gap-1">
                {NODE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateSelectedNode({ color: c })}
                    className={`w-5 h-5 rounded-full border-2 transition cursor-pointer ${
                      selectedNode.color === c ? 'border-slate-900 scale-110' : 'border-white'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={deleteSelectedNode}
                className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 font-medium cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Elimina nodo
              </button>
            </>
          ) : selectedEdge ? (
            <>
              <span className="font-semibold text-slate-600">Collegamento:</span>
              <input
                type="text"
                value={selectedEdge.label || ''}
                onChange={(e) => updateSelectedEdgeLabel(e.target.value)}
                className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-800 text-xs w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Etichetta collegamento..."
              />
              <button
                type="button"
                onClick={deleteSelectedEdge}
                className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 font-medium cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Elimina freccia
              </button>
            </>
          ) : null}
        </div>
      )}

      {/* Canvas */}
      <div
        ref={canvasRef}
        onClick={() => {
          setSelectedNodeId(null);
          setSelectedEdgeId(null);
        }}
        className="relative w-full select-none overflow-auto"
        style={{
          height: `${height}px`,
          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '20px 20px',
          backgroundColor: '#fafbff',
        }}
      >
        {/* SVG Edges Layer */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ minWidth: 740, minHeight: height }}>
          <defs>
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
            </marker>
            <marker
              id="arrowhead-active"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#4f46e5" />
            </marker>
          </defs>

          {edges.map((edge) => {
            const fromNode = nodes.find((n) => n.id === edge.from);
            const toNode = nodes.find((n) => n.id === edge.to);
            if (!fromNode || !toNode) return null;

            const start = getNodeCenter(fromNode);
            const end = getNodeCenter(toNode);
            const dx = end.cx - start.cx;
            const dy = end.cy - start.cy;
            const dist = Math.hypot(dx, dy) || 1;
            const padEnd = 36;
            const x2 = end.cx - (dx / dist) * padEnd;
            const y2 = end.cy - (dy / dist) * padEnd;
            const midX = (start.cx + x2) / 2;
            const midY = (start.cy + y2) / 2;
            const isSelected = selectedEdgeId === edge.id;

            return (
              <g key={edge.id}>
                <line
                  x1={start.cx}
                  y1={start.cy}
                  x2={x2}
                  y2={y2}
                  stroke={isSelected ? '#4f46e5' : '#94a3b8'}
                  strokeWidth={isSelected ? 3 : 2}
                  markerEnd={isSelected ? 'url(#arrowhead-active)' : 'url(#arrowhead)'}
                  className="pointer-events-auto cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!readOnly) {
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                    }
                  }}
                />
                {edge.label && (
                  <g
                    transform={`translate(${midX}, ${midY})`}
                    className="pointer-events-auto cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!readOnly) {
                        setSelectedEdgeId(edge.id);
                        setSelectedNodeId(null);
                      }
                    }}
                  >
                    <rect
                      x={-Math.max(26, edge.label.length * 3.5 + 10)}
                      y={-11}
                      width={Math.max(52, edge.label.length * 7 + 20)}
                      height={22}
                      rx={11}
                      fill={isSelected ? '#eef2ff' : '#ffffff'}
                      stroke={isSelected ? '#4f46e5' : '#cbd5e1'}
                      strokeWidth={1}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="11"
                      fontWeight="600"
                      fill={isSelected ? '#4338ca' : '#475569'}
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Nodes Layer */}
        {nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          const isConnectSource = connectFromId === node.id;
          return (
            <div
              key={node.id}
              onPointerDown={(e) => handlePointerDownNode(e, node)}
              style={{
                left: node.x,
                top: node.y,
                borderTopColor: node.color || '#4F46E5',
              }}
              className={`absolute w-[164px] min-h-[48px] px-3 py-2.5 rounded-xl bg-white border border-t-4 shadow-sm flex items-center justify-center text-center text-xs font-semibold text-slate-800 transition-shadow ${
                readOnly ? 'cursor-default' : connectMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
              } ${
                isConnectSource
                  ? 'ring-2 ring-amber-500 shadow-md'
                  : isSelected
                    ? 'ring-2 ring-indigo-500 shadow-md border-indigo-200'
                    : 'border-slate-200 hover:shadow-md'
              }`}
            >
              <span className="leading-snug break-words">{node.label}</span>
            </div>
          );
        })}

        {nodes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">
            Nessun nodo nella mappa. {!readOnly && 'Clicca "Aggiungi nodo" per iniziare.'}
          </div>
        )}
      </div>

      {!readOnly && (
        <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Trascina i nodi per posizionarli • Clicca un nodo o una freccia per modificarli</span>
          <span>
            {nodes.length} nodi • {edges.length} collegamenti
          </span>
        </div>
      )}
    </div>
  );
}

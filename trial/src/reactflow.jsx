// Candidate 3: React Flow drawing, laid out by the same ELK pass as candidate 2
// (React Flow has no layout of its own). Compiled to one static bundle.
import React, { useEffect, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { ReactFlow, Handle, Position, Background, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { layoutElk } from './layout-elk.js';
import { unionGeometry, toPath } from './geometry.js';
import { currentCase, docWith, header, done, avatar } from './common.js';

const c = currentCase();
header('React Flow (+ ELK layout)', c);

function PersonNode({ data }) {
  return (
    <div className={`rf-card${data.focal ? ' focal' : ''}${data.unknown ? ' unknown' : ''}`} style={{ width: data.w, height: data.h }}>
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} isConnectable={false} />
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} isConnectable={false} />
      {data.avatar.src ? (
        <img className="rf-avatar" src={data.avatar.src} alt="" />
      ) : (
        <span className="rf-avatar" style={{ background: data.avatar.color }}>{data.avatar.initial}</span>
      )}
      <span className="rf-name">{data.label}</span>
      {data.toggle && <span className="toggle">{data.toggle}</span>}
    </div>
  );
}

// One edge per union draws the whole pedigree connector from shared geometry,
// ignoring React Flow's own handle coordinates.
function UnionEdge({ data }) {
  return (
    <g>
      <path d={toPath(data.lines)} className="link" fill="none" />
      <circle cx={data.junction.x} cy={data.junction.y} r={3.5} className="dot" />
    </g>
  );
}

const nodeTypes = { person: PersonNode };
const edgeTypes = { union: UnionEdge };

function App() {
  const [collapsed, setCollapsed] = useState(() => new Set(c.view?.collapsed ?? []));
  const [graph, setGraph] = useState(null);

  useEffect(() => {
    const t0 = performance.now();
    const doc = docWith(c, collapsed);
    layoutElk(doc).then(({ cards }) => {
      const hasKids = new Set(doc.unions.filter((u) => u.children.length).flatMap((u) => u.partners));
      const nodes = doc.people.map((p) => {
        const b = cards.get(p.id);
        const canToggle = c.view && (hasKids.has(p.id) || collapsed.has(p.id));
        return {
          id: p.id,
          type: 'person',
          position: { x: b.x, y: b.y },
          data: { label: p.unknown ? 'Unknown' : p.name, avatar: avatar(p), w: b.w, h: b.h, focal: p.id === c.focal, unknown: p.unknown, toggle: canToggle ? (collapsed.has(p.id) ? '+' : '−') : null },
        };
      });
      const edges = unionGeometry(doc, cards).map((g) => {
        const u = doc.unions.find((x) => x.id === g.union);
        return { id: g.union, source: u.partners[0], target: u.partners[1], type: 'union', data: g };
      });
      setGraph({ nodes, edges, t0, n: doc.people.length });
    });
  }, [collapsed]);

  useEffect(() => {
    if (graph) requestAnimationFrame(() => done({ ms: Math.round(performance.now() - graph.t0), people: graph.n, drawn: graph.n }));
  }, [graph]);

  const onNodeClick = useCallback((_, node) => {
    if (!node.data.toggle) return;
    setCollapsed((s) => {
      const n = new Set(s);
      n.has(node.id) ? n.delete(node.id) : n.add(node.id);
      return n;
    });
  }, []);

  if (!graph) return null;
  return (
    <ReactFlow
      nodes={graph.nodes}
      edges={graph.edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      onNodeClick={onNodeClick}
      fitView
      fitViewOptions={{ padding: 0.08 }}
      proOptions={{ hideAttribution: false }}
    >
      <Background gap={24} size={1} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}

createRoot(document.getElementById('chart')).render(<App />);

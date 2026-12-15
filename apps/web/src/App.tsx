import { useRef } from "react";

import { Canvas } from "./canvas/Canvas";
import { Topbar } from "./components/layout/Topbar";
import { Toolbar } from "./components/toolbar/Toolbar";
import { ZoomControls } from "./components/toolbar/ZoomControls";
import { useBoardShortcuts } from "./hooks/useBoardShortcuts";

function App() {
  const boardRef = useRef<HTMLElement | null>(null);

  useBoardShortcuts();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-zinc-50">
      <Topbar />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <Toolbar />
        <Canvas containerRef={boardRef} />
        <ZoomControls containerRef={boardRef} />
      </div>
    </div>
  );
}

export default App;

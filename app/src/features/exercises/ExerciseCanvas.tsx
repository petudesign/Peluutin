import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { RotateCcw, ZoomIn } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  getExerciseCourt,
  getExerciseHoops,
  getExercisePitchDimensions,
  type ExerciseCourtId,
  type ExercisePitchDimensions,
} from "./exerciseCourts";
import {
  buildExerciseTimeline,
  getExercisePlayerFocus,
  getExercise2dFitZoom,
  exerciseAnnotationIntersectsBox,
  getExerciseMarkerPositionAt,
  type ExerciseAnnotation,
  type ExerciseGoalSize,
  type ExerciseMarker,
  type ExercisePath,
  type ExercisePitchOrientation,
  type ExercisePitchPreset,
  type ExercisePitchStyle,
  type ExerciseTool,
  type ExerciseView,
} from "./exerciseTypes";
import { Marker } from "./canvas/Marker";
import { Annotation, TextEditorTracker } from "./canvas/annotations";
import { COURT_RENDERERS } from "./canvas/courts";
import { AnimatedPath, HoopTarget, PathTarget } from "./canvas/paths";
import { PitchLine, TWO_D_VERTICAL_OFFSET } from "./canvas/primitives";

interface ExerciseCanvasProps {
  court?: ExerciseCourtId;
  theme: "light" | "dark";
  view: ExerciseView;
  tool: ExerciseTool;
  markers: ExerciseMarker[];
  paths: ExercisePath[];
  annotations: ExerciseAnnotation[];
  goalSize: ExerciseGoalSize;
  pitchPreset: ExercisePitchPreset;
  pitchOrientation: ExercisePitchOrientation;
  pitchStyle: ExercisePitchStyle;
  showNames: boolean;
  zoomScale?: number;
  labelScale?: number;
  showResetAtDefault?: boolean;
  interactive?: boolean;
  selectedIds: string[];
  selectedAnnotationIds: string[];
  selectedAnnotationId: string | null;
  selectedPathId: string | null;
  editingTextId: string | null;
  playbackPositionMs: number;
  showPlaybackFrame: boolean;
  onSelect: (id: string | null, additive?: boolean) => void;
  onBoxSelect: (ids: string[], annotationIds: string[], additive: boolean) => void;
  onSelectAnnotation: (id: string) => void;
  onSelectPath: (id: string) => void;
  onChangeText: (id: string, text: string) => void;
  onFinishTextEdit: (id: string) => void;
  onMove: (id: string, x: number, z: number) => void;
  onPitchPointer: (phase: "down" | "move" | "up", x: number, z: number) => void;
  onEraseAnnotation: (id: string) => void;
  /** Called when a basket is clicked while the shot tool is active. */
  onHoopPointer?: (hoop: { x: number; z: number }) => void;
}

function CameraControls({
  view,
  dimensions,
  reference,
  pitchOrientation,
  zoomScale = 1,
  resetSignal,
  onZoomChange,
}: {
  view: ExerciseView;
  dimensions: ExercisePitchDimensions;
  reference: ExercisePitchDimensions;
  pitchOrientation: ExercisePitchOrientation;
  zoomScale?: number;
  resetSignal: number;
  onZoomChange: (percent: number) => void;
}) {
  const { camera, gl, size } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controlsRef.current = controls;
    controls.target.set(0, 0, 0);
    controls.enableDamping = true;
    controls.enableRotate = false;
    controls.enablePan = false;
    let defaultZoom = 1,
      defaultDistance = 1;
    if (view === "2d") {
      const orthographic = camera as THREE.OrthographicCamera,
        fitZoom = getExercise2dFitZoom(size.width, size.height, dimensions, pitchOrientation) * zoomScale;
      camera.position.z = 0.01 + TWO_D_VERTICAL_OFFSET;
      controls.target.set(0, 0, TWO_D_VERTICAL_OFFSET);
      orthographic.zoom = fitZoom;
      orthographic.updateProjectionMatrix();
      controls.minZoom = fitZoom * 0.72;
      controls.maxZoom = fitZoom * 2.4;
      controls.update();
      defaultZoom = fitZoom;
      controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
    } else {
      const scale = dimensions.groundLength / reference.groundLength;
      if (size.width / size.height < 1.15 || pitchOrientation === "portrait")
        camera.position.set(0, 12 * scale, 17 * scale);
      else camera.position.set(0, 8 * scale, 8.8 * scale);
      controls.minDistance = 7 * scale;
      controls.maxDistance = 30 * scale;
      controls.maxPolarAngle = Math.PI / 2.1;
      defaultDistance = camera.position.distanceTo(controls.target);
    }
    const reportZoom = () =>
      onZoomChange(
        Math.round(
          view === "2d"
            ? ((camera as THREE.OrthographicCamera).zoom / defaultZoom) * 100
            : (defaultDistance / camera.position.distanceTo(controls.target)) * 100,
        ),
      );
    const setCameraDrag = (enabled: boolean) => {
      controls.enableRotate = enabled && view === "3d";
      controls.enablePan = enabled;
    };
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === "Shift") setCameraDrag(true);
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift") setCameraDrag(false);
    };
    const pointerDown = (event: PointerEvent) => {
      if (event.shiftKey) setCameraDrag(true);
    };
    const pointerUp = () => setCameraDrag(false);
    const blur = () => setCameraDrag(false);
    gl.domElement.addEventListener("pointerdown", pointerDown, true);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    controls.addEventListener("change", reportZoom);
    controls.update();
    controls.saveState();
    reportZoom();
    return () => {
      controlsRef.current = null;
      gl.domElement.removeEventListener("pointerdown", pointerDown, true);
      window.removeEventListener("pointerup", pointerUp);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
      controls.removeEventListener("change", reportZoom);
      controls.dispose();
    };
  }, [camera, dimensions, gl, onZoomChange, pitchOrientation, reference, size.height, size.width, view, zoomScale]);
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.reset();
    controls.update();
    onZoomChange(100);
  }, [onZoomChange, resetSignal]);
  return null;
}

type PointerCaptureTarget = {
  setPointerCapture: (pointerId: number) => void;
  releasePointerCapture: (pointerId: number) => void;
};

function SelectionBox({ start, end }: { start: { x: number; z: number }; end: { x: number; z: number } }) {
  const left = Math.min(start.x, end.x),
    right = Math.max(start.x, end.x),
    top = Math.min(start.z, end.z),
    bottom = Math.max(start.z, end.z);
  return (
    <group>
      <mesh position={[(left + right) / 2, 0.09, (top + bottom) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[right - left, bottom - top]} />
        <meshBasicMaterial color="#5da8ff" transparent opacity={0.13} depthWrite={false} />
      </mesh>
      <PitchLine
        y={0.105}
        color="#75d7ff"
        points={[
          [left, top],
          [right, top],
          [right, bottom],
          [left, bottom],
          [left, top],
        ]}
      />
    </group>
  );
}

function Scene(
  props: ExerciseCanvasProps & {
    editingInputRef: RefObject<HTMLInputElement | null>;
    resetSignal: number;
    onZoomChange: (percent: number) => void;
  },
) {
  const dragging = useRef<string | null>(null),
    [selectionBox, setSelectionBox] = useState<{
      start: { x: number; z: number };
      end: { x: number; z: number };
      additive: boolean;
    } | null>(null),
    markerMap = useMemo(() => Object.fromEntries(props.markers.map((marker) => [marker.id, marker])), [props.markers]),
    editingText = props.annotations.find((item) => item.id === props.editingTextId);
  const court = getExerciseCourt(props.court),
    { Surface, Ball, shotArcs, figureHeight, outfit, ballHeights, ballRadius, lob } = COURT_RENDERERS[court.id];
  const timeline = useMemo(
    () => buildExerciseTimeline(props.paths, props.markers, court.pace),
    [court.pace, props.markers, props.paths],
  );
  const timelineByPath = useMemo(
    () => new Map(timeline.entries.map((entry) => [entry.pathId, entry])),
    [timeline.entries],
  );
  // Every player looks somewhere that makes sense at this moment, also when nothing plays: the start of the drill is shown.
  const focusPositionMs = props.showPlaybackFrame ? props.playbackPositionMs : 0;
  const focuses = useMemo(
    () =>
      new Map(
        props.markers
          .filter((marker) => marker.kind === "player")
          .map((marker) => [
            marker.id,
            getExercisePlayerFocus(marker, props.markers, props.paths, timeline.entries, focusPositionMs),
          ]),
      ),
    [focusPositionMs, props.markers, props.paths, timeline.entries],
  );
  const animatedMarkerPositions = useMemo(() => {
    const positions = new Map<string, THREE.Vector3>();
    if (!props.showPlaybackFrame) return positions;
    props.markers.forEach((marker) => {
      const position = getExerciseMarkerPositionAt(marker, props.paths, timeline.entries, props.playbackPositionMs);
      positions.set(marker.id, new THREE.Vector3(position.x, 0.075, position.z));
    });
    return positions;
  }, [props.markers, props.paths, props.playbackPositionMs, props.showPlaybackFrame, timeline.entries]);
  const dimensions = getExercisePitchDimensions(court.id, props.pitchPreset),
    reference = court.presets[0].dimensions,
    limitX = dimensions.length / 2 - 0.25,
    limitZ = dimensions.width / 2 - 0.25;
  const pitchPoint = (point: THREE.Vector3) =>
    props.pitchOrientation === "portrait" ? { x: -point.z, z: point.x } : { x: point.x, z: point.z };
  const pointer = (phase: "down" | "move" | "up", event: ThreeEvent<PointerEvent>) => {
    const groundPoint = event.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.01),
      new THREE.Vector3(),
    );
    if (!groundPoint || props.interactive === false) return;
    event.stopPropagation();
    const point = pitchPoint(groundPoint),
      bounded = {
        x: THREE.MathUtils.clamp(point.x, -limitX, limitX),
        z: THREE.MathUtils.clamp(point.z, -limitZ, limitZ),
      };
    if (phase === "move" && dragging.current) props.onMove(dragging.current, bounded.x, bounded.z);
    if (props.tool === "select" && !dragging.current) {
      if (phase === "down") {
        (event.target as unknown as PointerCaptureTarget).setPointerCapture(event.pointerId);
        if (!event.shiftKey) props.onSelect(null);
        setSelectionBox({ start: bounded, end: bounded, additive: event.shiftKey });
      } else if (phase === "move" && selectionBox)
        setSelectionBox((current) => (current ? { ...current, end: bounded } : null));
      else if (phase === "up" && selectionBox) {
        const left = Math.min(selectionBox.start.x, bounded.x),
          right = Math.max(selectionBox.start.x, bounded.x),
          top = Math.min(selectionBox.start.z, bounded.z),
          bottom = Math.max(selectionBox.start.z, bounded.z);
        props.onBoxSelect(
          props.markers
            .filter((marker) => marker.x >= left && marker.x <= right && marker.z >= top && marker.z <= bottom)
            .map((marker) => marker.id),
          props.annotations
            .filter((item) => exerciseAnnotationIntersectsBox(item, { left, right, top, bottom }))
            .map((item) => item.id),
          selectionBox.additive,
        );
        setSelectionBox(null);
        (event.target as unknown as PointerCaptureTarget).releasePointerCapture(event.pointerId);
      }
      return;
    }
    if (phase === "up") dragging.current = null;
    if (["draw", "line", "arrow", "rectangle", "circle"].includes(props.tool)) {
      const target = event.target as unknown as PointerCaptureTarget;
      if (phase === "down") target.setPointerCapture(event.pointerId);
      if (phase === "up") target.releasePointerCapture(event.pointerId);
    }
    props.onPitchPointer(phase, point.x, point.z);
  };
  return (
    <>
      <color attach="background" args={[props.theme === "dark" ? "#081217" : "#e7edef"]} />
      <ambientLight intensity={props.theme === "dark" ? 1.25 : 1.55} />
      <directionalLight
        position={[4, 9, 5]}
        intensity={props.theme === "dark" ? 1.8 : 1.55}
        castShadow={props.view === "3d"}
      />
      <group rotation={[0, props.pitchOrientation === "portrait" ? Math.PI / 2 : 0, 0]}>
        <Surface
          preset={props.pitchPreset}
          dimensions={dimensions}
          reference={reference}
          goalSize={props.goalSize}
          style={props.pitchStyle}
        />
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, 0]}
          onPointerMove={(event: ThreeEvent<PointerEvent>) => {
            if (!event.shiftKey) pointer("move", event);
          }}
          onPointerUp={(event: ThreeEvent<PointerEvent>) => {
            if (!event.shiftKey) pointer("up", event);
          }}
          onPointerCancel={(event: ThreeEvent<PointerEvent>) => pointer("up", event)}
          onPointerDown={(event: ThreeEvent<PointerEvent>) => {
            if (event.shiftKey) return;
            if (props.tool !== "select" && props.tool !== "pass" && props.tool !== "run") props.onSelect(null);
            pointer("down", event);
          }}
        >
          <planeGeometry args={[dimensions.length, dimensions.width]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {props.paths.map((path) => {
          const timelineEntry = timelineByPath.get(path.id),
            source = markerMap[path.fromId],
            from = source ? { ...source, ...timelineEntry?.from } : null,
            targetMarker = path.toId ? markerMap[path.toId] : null,
            to: PathTarget | null = targetMarker
              ? { ...targetMarker, ...timelineEntry?.to }
              : timelineEntry?.to
                ? { ...timelineEntry.to, kind: "point" }
                : null;
          return from && to && timelineEntry ? (
            <AnimatedPath
              key={path.id}
              path={path}
              Ball={Ball}
              ballScale={court.markerScale}
              ballSize={ballRadius}
              lob={lob}
              shotArcs={shotArcs}
              ballHeights={ballHeights}
              view={props.view}
              from={from}
              to={to}
              theme={props.theme}
              playbackPositionMs={props.playbackPositionMs}
              showPlaybackFrame={props.showPlaybackFrame}
              timelineEntry={timelineEntry}
              timelineTotalMs={timeline.totalMs}
              selected={path.id === props.selectedPathId}
              erase={props.tool === "erase"}
              interactive={props.interactive !== false && (props.tool === "select" || props.tool === "erase")}
              onSelect={props.onSelectPath}
            />
          ) : null;
        })}
        {props.annotations.map((item) => (
          <Annotation
            key={item.id}
            item={item}
            erase={props.tool === "erase"}
            editing={item.id === props.editingTextId}
            selected={props.selectedAnnotationIds.includes(item.id)}
            theme={props.theme}
            interactive={props.interactive !== false && (props.tool === "select" || props.tool === "erase")}
            onErase={props.onEraseAnnotation}
            onSelect={props.onSelectAnnotation}
          />
        ))}
        {shotArcs &&
          props.tool === "shot" &&
          props.interactive !== false &&
          props.onHoopPointer &&
          getExerciseHoops(court.id, props.pitchPreset).map((hoop) => (
            <HoopTarget
              key={hoop.x}
              hoop={hoop}
              rim={shotArcs.jump.rim}
              onPointerDown={() => props.onHoopPointer?.(hoop)}
            />
          ))}
        {selectionBox && <SelectionBox start={selectionBox.start} end={selectionBox.end} />}
        {props.markers.map((marker) => (
          <Marker
            key={marker.id}
            marker={marker}
            Ball={Ball}
            ballSize={ballRadius}
            scale={court.markerScale}
            figureHeight={figureHeight}
            outfit={outfit}
            focus={focuses.get(marker.id)}
            handPoses={Boolean(ballHeights)}
            animatedPosition={animatedMarkerPositions.get(marker.id)}
            selected={props.selectedIds.includes(marker.id)}
            theme={props.theme}
            view={props.view}
            labelScale={props.labelScale}
            showName={props.showNames && marker.kind !== "goal"}
            interactive={
              props.interactive !== false && ["select", "erase", "pass", "run", "dribble", "shot"].includes(props.tool)
            }
            onPointerDown={(id, additive) => {
              if (props.tool === "select") dragging.current = id;
              props.onSelect(id, additive);
            }}
          />
        ))}
        {editingText && (
          <TextEditorTracker item={editingText} inputRef={props.editingInputRef} orientation={props.pitchOrientation} />
        )}
      </group>
      <CameraControls
        view={props.view}
        dimensions={dimensions}
        reference={reference}
        pitchOrientation={props.pitchOrientation}
        zoomScale={props.zoomScale}
        resetSignal={props.resetSignal}
        onZoomChange={props.onZoomChange}
      />
    </>
  );
}

export function ExerciseCanvas(props: ExerciseCanvasProps) {
  const is2d = props.view === "2d",
    editingText = props.annotations.find((item) => item.id === props.editingTextId),
    editingInputRef = useRef<HTMLInputElement>(null);
  const [zoomPercent, setZoomPercent] = useState(100),
    [resetSignal, setResetSignal] = useState(0);
  useEffect(() => setZoomPercent(100), [props.pitchOrientation, props.court, props.pitchPreset, props.view]);
  return (
    <>
      <div className="exercise-canvas-wrap">
        <Canvas
          key={`${props.court ?? "football"}-${props.view}-${props.pitchPreset}-${props.pitchOrientation}`}
          className="exercise-canvas"
          gl={{ preserveDrawingBuffer: true }}
          shadows={!is2d}
          orthographic={is2d}
          camera={
            is2d
              ? { position: [0, 10, 0.01], zoom: 82, near: 0.1, far: 30 }
              : { position: [0, 8, 8.8], fov: 42, near: 0.1, far: 60 }
          }
          dpr={[1, 1.5]}
        >
          <Scene {...props} editingInputRef={editingInputRef} resetSignal={resetSignal} onZoomChange={setZoomPercent} />
        </Canvas>
        {editingText && (
          <input
            ref={editingInputRef}
            className="exercise-canvas-text-input"
            autoFocus
            value={editingText.text || ""}
            placeholder="Kirjoita teksti"
            aria-label="Kentän teksti"
            onPointerDown={(event) => event.stopPropagation()}
            onChange={(event) => props.onChangeText(editingText.id, event.target.value.slice(0, 80))}
            onBlur={() => props.onFinishTextEdit(editingText.id)}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
            }}
          />
        )}
      </div>
      <div className="exercise-zoom-status" aria-label={`Näkymän zoomaus ${zoomPercent} prosenttia`}>
        <output>
          <ZoomIn size={15} />
          {zoomPercent} %
        </output>
        {(props.showResetAtDefault !== false || zoomPercent !== 100) && (
          <button
            onClick={() => setResetSignal((current) => current + 1)}
            title="Palauta näkymä 100 prosenttiin"
            aria-label="Palauta näkymä 100 prosenttiin"
          >
            <RotateCcw size={14} />
            Palauta
          </button>
        )}
      </div>
    </>
  );
}

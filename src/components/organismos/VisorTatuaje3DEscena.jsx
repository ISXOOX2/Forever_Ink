// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • Escena 3D del visor: un maniquí armado con formas simples (cápsulas y esferas) de three.js,
//   renderizado con @react-three/fiber. No necesita descargar ningún modelo externo.
// • El tatuaje se pega sobre la pieza del cuerpo con un "decal" (una proyección de la imagen sobre
//   la superficie), así se curva con el brazo, la espalda, etc.
// • La cámara vuela suavemente hacia la zona elegida; el usuario puede girar, acercar y alejar.
// • Este archivo se carga con React.lazy: three.js solo se descarga cuando el cliente abre el visor.
// ───────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Decal, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { PIEZAS, configuracionZona, medidasTatuaje } from '../../utils/zonas.js';

const COLOR_PIEL = '#d8b49a';

/** Cápsula con escala opcional ya "horneada" en la geometría (así el decal no se deforma). */
function capsula(radio, largo, escala = [1, 1, 1]) {
  const g = new THREE.CapsuleGeometry(radio, largo, 12, 28);
  g.scale(...escala);
  return g;
}

function crearGeometrias() {
  const pie = new THREE.CapsuleGeometry(0.035, 0.12, 8, 16);
  pie.rotateX(Math.PI / 2);
  pie.scale(1, 0.7, 1);
  return {
    cabeza: new THREE.SphereGeometry(0.115, 40, 28),
    cuello: capsula(0.05, 0.08),
    torso: capsula(0.17, 0.32, [1.15, 1, 0.75]),
    pelvis: capsula(0.16, 0.06, [1.15, 1, 0.75]),
    brazo: capsula(0.045, 0.24),
    antebrazo: capsula(0.038, 0.22),
    mano: capsula(0.03, 0.08),
    muslo: capsula(0.075, 0.24),
    pantorrilla: capsula(0.055, 0.22),
    pie,
  };
}

/** Nombre de la geometría de una pieza: "brazoI" -> "brazo". */
const tipoDePieza = (nombre) => nombre.replace(/[ID]$/, '');

/**
 * Convierte la imagen del tatuaje en textura. Si la imagen no tiene fondo transparente
 * (un JPG, por ejemplo) y quitarFondo está activo, el blanco se vuelve transparente
 * para que se vea como tinta sobre la piel.
 */
function useTextura(url, quitarFondo) {
  const [textura, setTextura] = useState(null);
  useEffect(() => {
    if (!url) { setTextura(null); return undefined; }
    let activo = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!activo) return;
      const escala = Math.min(1, 768 / Math.max(img.width, img.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.max(1, Math.round(img.width * escala));
      lienzo.height = Math.max(1, Math.round(img.height * escala));
      const ctx = lienzo.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
      if (quitarFondo) {
        const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
        const px = datos.data;
        let yaTransparente = false;
        for (let i = 3; i < px.length; i += 4 * 97) if (px[i] < 250) { yaTransparente = true; break; }
        if (!yaTransparente) {
          for (let i = 0; i < px.length; i += 4) {
            const minimo = Math.min(px[i], px[i + 1], px[i + 2]);
            // Blanco puro -> transparente; gris claro -> semitransparente (borde suave).
            if (minimo > 225) px[i + 3] = 0;
            else if (minimo > 170) px[i + 3] = Math.round(((225 - minimo) / 55) * 255);
          }
          ctx.putImageData(datos, 0, 0);
        }
      }
      const t = new THREE.CanvasTexture(lienzo);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      setTextura((anterior) => { anterior?.dispose(); return t; });
    };
    img.onerror = () => { if (activo) setTextura(null); };
    img.src = url;
    return () => { activo = false; };
  }, [url, quitarFondo]);
  return textura;
}

function Maniqui({ geometrias, config, textura, anchoM, altoM, giro }) {
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: COLOR_PIEL, roughness: 0.75, metalness: 0 }), []);
  const rot = config ? [config.rot[0], config.rot[1], giro] : [0, 0, 0];
  return (
    <group>
      {Object.entries(PIEZAS).map(([nombre, posicion]) => (
        <mesh key={nombre} geometry={geometrias[tipoDePieza(nombre)]} material={material} position={posicion}>
          {config && textura && config.parte === nombre && (
            <Decal position={config.pos} rotation={rot} scale={[anchoM, altoM, 0.14]}>
              <meshStandardMaterial
                map={textura} transparent polygonOffset polygonOffsetFactor={-8}
                depthWrite={false} roughness={0.6}
              />
            </Decal>
          )}
        </mesh>
      ))}
      {/* Base circular para que el maniquí no flote */}
      <mesh position={[0, -0.012, 0.03]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.5, 48]} />
        <meshStandardMaterial color="#2b2b2b" roughness={0.9} />
      </mesh>
    </group>
  );
}

/** Mueve la cámara con suavidad hacia la vista pedida; si el usuario toca el modelo, se detiene. */
function Camara({ vista }) {
  const controles = useRef(null);
  const { camera } = useThree();
  const animacion = useRef(null);

  useEffect(() => {
    animacion.current = { camara: new THREE.Vector3(...vista.camara), objetivo: new THREE.Vector3(...vista.objetivo) };
  }, [vista]);

  useFrame((_, delta) => {
    const a = animacion.current;
    const c = controles.current;
    if (!a || !c) return;
    // Suavizado que no depende de los fotogramas por segundo del equipo
    const paso = 1 - Math.exp(-Math.min(delta, 0.1) * 7);
    camera.position.lerp(a.camara, paso);
    c.target.lerp(a.objetivo, paso);
    c.update();
    if (camera.position.distanceTo(a.camara) < 0.004 && c.target.distanceTo(a.objetivo) < 0.004) animacion.current = null;
  });

  return (
    <OrbitControls
      ref={controles} makeDefault enablePan={false} enableDamping
      minDistance={0.4} maxDistance={4.2} minPolarAngle={0.25} maxPolarAngle={Math.PI - 0.35}
      onStart={() => { animacion.current = null; }}
    />
  );
}

/**
 * Props: imagenUrl, zona, lado, anchoCm, altoCm, giroGrados, quitarFondo, vista ({ camara, objetivo }).
 * Dibuja el maniquí y el tatuaje; no tiene controles de interfaz (están en VisorTatuaje3D).
 */
export default function VisorTatuaje3DEscena({ imagenUrl, zona, lado, anchoCm, altoCm, giroGrados, quitarFondo, vista }) {
  const geometrias = useMemo(crearGeometrias, []);
  const textura = useTextura(imagenUrl, quitarFondo);
  const config = useMemo(() => configuracionZona(zona, lado), [zona, lado]);
  const medidas = useMemo(() => medidasTatuaje({ anchoCm, altoCm, zona, lado }), [anchoCm, altoCm, zona, lado]);

  useEffect(() => () => Object.values(geometrias).forEach((g) => g.dispose()), [geometrias]);

  return (
    <Canvas
      dpr={[1, 2]} camera={{ position: [0, 1.2, 3.2], fov: 38, near: 0.05, far: 20 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
    >
      <color attach="background" args={['#ececec']} />
      <hemisphereLight args={['#ffffff', '#8a8a8a', 1.1]} />
      <directionalLight position={[2.5, 3, 3]} intensity={1.6} />
      <directionalLight position={[-2.5, 2, -3]} intensity={0.9} />
      <Maniqui
        geometrias={geometrias} config={config} textura={textura}
        anchoM={medidas.anchoM} altoM={medidas.altoM} giro={(giroGrados * Math.PI) / 180}
      />
      <Camara vista={vista} />
    </Canvas>
  );
}

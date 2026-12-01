// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • Escena 3D del visor: un cuerpo humano (malla MakeHuman, licencia CC0, en public/modelos/cuerpo.bin)
//   renderizado con three.js a través de @react-three/fiber.
// • El tatuaje se pega sobre la piel con un "decal" (una proyección de la imagen sobre la superficie),
//   así se curva con el brazo, la espalda, etc. El punto exacto se calcula con un rayo (utils/cuerpo3d.js).
// • La cámara vuela suavemente hacia la zona elegida; el usuario puede girar, acercar y alejar.
// • Este archivo se carga con React.lazy: three.js solo se descarga cuando el cliente abre el visor.
// ───────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Decal, Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { medidasTatuaje } from '../../utils/zonas.js';
import { cargarCuerpo, colocarTatuaje } from '../../utils/cuerpo3d.js';

const COLOR_PIEL = '#cfcfcf';
const URL_CUERPO = `${import.meta.env.BASE_URL}modelos/cuerpo.bin`;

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

/** Cuerpo humano con el tatuaje proyectado sobre la piel. */
function Cuerpo({ geometria, colocacion, textura, anchoM, altoM, giro }) {
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: COLOR_PIEL, roughness: 0.85, metalness: 0 }), []);
  return (
    <mesh geometry={geometria} material={material}>
      {colocacion && textura && (
        <Decal
          position={colocacion.punto}
          rotation={[colocacion.rotacion[0], colocacion.rotacion[1], colocacion.rotacion[2] + giro]}
          scale={[anchoM, altoM, 0.14]}
        >
          <meshStandardMaterial
            map={textura} transparent polygonOffset polygonOffsetFactor={-8}
            depthWrite={false} roughness={0.6}
          />
        </Decal>
      )}
    </mesh>
  );
}

const GENERAL = { frente: [0, 1.0, 3.4], espalda: [0, 1.0, -3.4] };

/** Dónde se pone la cámara según la vista pedida ('frente', 'espalda' o 'zona'). */
function posicionDeCamara(modo, colocacion, maxCm) {
  if (modo !== 'zona' || !colocacion) {
    return { camara: GENERAL[modo === 'espalda' ? 'espalda' : 'frente'], objetivo: [0, 0.9, 0] };
  }
  const distancia = maxCm <= 6 ? 0.6 : maxCm <= 12 ? 0.85 : maxCm <= 16 ? 1.2 : 1.6;
  const p = new THREE.Vector3(...colocacion.punto);
  const n = new THREE.Vector3(...colocacion.normal);
  const camara = p.clone().add(n.multiplyScalar(distancia));
  return { camara: camara.toArray(), objetivo: p.toArray() };
}

/** Mueve la cámara con suavidad hacia la vista pedida; si el usuario toca el modelo, se detiene. */
function Camara({ destino }) {
  const controles = useRef(null);
  const { camera } = useThree();
  const animacion = useRef(null);

  useEffect(() => {
    animacion.current = { camara: new THREE.Vector3(...destino.camara), objetivo: new THREE.Vector3(...destino.objetivo) };
  }, [destino]);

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
      minDistance={0.35} maxDistance={5} minPolarAngle={0.2} maxPolarAngle={Math.PI - 0.3}
      onStart={() => { animacion.current = null; }}
    />
  );
}

/**
 * Props: imagenUrl, zona, lado, anchoCm, altoCm, giroGrados, quitarFondo,
 * vista ({ modo: 'zona' | 'frente' | 'espalda', n }). No tiene controles de interfaz (están en VisorTatuaje3D).
 */
export default function VisorTatuaje3DEscena({ imagenUrl, zona, lado, anchoCm, altoCm, giroGrados, quitarFondo, vista, onError }) {
  const [geometria, setGeometria] = useState(null);
  const textura = useTextura(imagenUrl, quitarFondo);

  useEffect(() => {
    let activo = true;
    cargarCuerpo(URL_CUERPO)
      .then((g) => { if (activo) setGeometria(g); })
      .catch(() => { if (activo) onError?.(); });
    return () => { activo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => geometria?.dispose(), [geometria]);

  const colocacion = useMemo(() => (geometria ? colocarTatuaje(geometria, zona, lado) : null), [geometria, zona, lado]);
  const medidas = useMemo(() => medidasTatuaje({ anchoCm, altoCm, zona }), [anchoCm, altoCm, zona]);
  const destino = useMemo(
    () => posicionDeCamara(vista.modo, colocacion, medidas.maximo),
    // vista.n fuerza un destino nuevo aunque la zona sea la misma
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vista.modo, vista.n, colocacion, medidas.maximo],
  );

  return (
    <Canvas
      dpr={[1, 2]} camera={{ position: [0, 1.2, 3.4], fov: 36, near: 0.05, far: 20 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
    >
      <color attach="background" args={['#f2f2f2']} />
      <hemisphereLight args={['#ffffff', '#9a9a9a', 1.2]} />
      <directionalLight position={[2.5, 3, 3]} intensity={1.7} />
      <directionalLight position={[-2.5, 2, -3]} intensity={1.0} />
      {geometria ? (
        <Cuerpo
          geometria={geometria} colocacion={colocacion} textura={textura}
          anchoM={medidas.anchoM} altoM={medidas.altoM} giro={(giroGrados * Math.PI) / 180}
        />
      ) : (
        <Html center><span className="small text-muted">Cargando el maniquí…</span></Html>
      )}
      <ContactShadows position={[0, 0, 0]} opacity={0.5} scale={3} blur={2.6} far={1.2} />
      <Camara destino={destino} />
    </Canvas>
  );
}

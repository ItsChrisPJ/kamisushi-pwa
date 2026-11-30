import { BRANCHES } from '../config/branches.ts';
import { findNearestBranch } from '../services/branch-locator.ts';
import { mapGeolocationError } from '../services/geolocation.ts';
import type {
  BranchConfig,
  BranchDistance,
  NearestBranchResult,
  UserPosition,
} from '../types/domain.ts';
import type { AppStore } from './app-store.ts';

/** 'user': el cliente pidió detectar. 'auto': al cargar, con permiso ya concedido. */
export type DetectionTrigger = 'user' | 'auto';

export type DetectionOutcome =
  | { readonly kind: 'selected' | 'kept' | 'failed'; readonly message: string }
  | { readonly kind: 'busy' };

export interface BranchDetectionDeps {
  readonly requestPosition: () => Promise<UserPosition>;
  readonly branches?: readonly BranchConfig[];
  /** true cuando la detección automática no debe cambiar el local (ej. carrito abierto). */
  readonly isSelectionLocked?: () => boolean;
}

export interface BranchDetector {
  detect(trigger: DetectionTrigger): Promise<DetectionOutcome>;
}

/** El margen de error del GPS alcanza para invertir el orden de las dos más cercanas. */
function isAmbiguous(ranked: readonly BranchDistance[], accuracyMeters: number | null): boolean {
  const [first, second] = ranked;
  if (!first || !second || accuracyMeters === null) return false;
  return second.distanceKm - first.distanceKm < (accuracyMeters * 2) / 1000;
}

function describeSelection(
  result: NearestBranchResult,
  accuracyMeters: number | null,
): string {
  const { branch, distanceKm } = result.nearest;
  const parts = [`Sucursal más cercana: ${branch.shortName} (~${distanceKm} km en línea recta).`];

  // La ruta por calle nunca es más corta que la línea recta, así que este aviso es seguro.
  if (distanceKm > branch.maxDistanceKm) {
    parts.push(
      `Estás fuera del radio de reparto (${branch.maxDistanceKm} km): puedes retirar en local.`,
    );
  }

  parts.push(
    isAmbiguous(result.ranked, accuracyMeters)
      ? 'Tu ubicación es poco precisa: confirma que sea tu local o elige otro.'
      : 'Puedes cambiarla manualmente.',
  );
  return parts.join(' ');
}

function describeKept(current: BranchConfig, result: NearestBranchResult): string {
  const { branch, distanceKm } = result.nearest;
  if (branch.id === current.id) {
    return `${current.shortName} es tu sucursal más cercana (~${distanceKm} km en línea recta).`;
  }
  return `Mantuvimos ${current.shortName}. La más cercana a ti es ${branch.shortName} (~${distanceKm} km); cámbiala si lo prefieres.`;
}

/**
 * Orquesta GPS → Haversine → AppStore. La elección manual del cliente siempre gana sobre
 * una detección automática o sobre un GPS que respondió después de que él eligiera.
 */
export function createBranchDetector(
  appStore: AppStore,
  deps: BranchDetectionDeps,
): BranchDetector {
  const branches = deps.branches ?? BRANCHES;
  let isDetecting = false;
  let requestSeq = 0;

  const mustKeepSelection = (trigger: DetectionTrigger, revisionAtStart: number): boolean => {
    const state = appStore.getState();
    if (state.manualSelectionRevision !== revisionAtStart) return true;
    if (trigger === 'user') return false;
    return state.branchSelectionSource === 'manual' || (deps.isSelectionLocked?.() ?? false);
  };

  const detect = async (trigger: DetectionTrigger): Promise<DetectionOutcome> => {
    if (isDetecting) return { kind: 'busy' };
    isDetecting = true;
    const currentSeq = ++requestSeq;
    const revisionAtStart = appStore.getState().manualSelectionRevision;

    if (trigger === 'user') {
      appStore.setGeolocationLocating();
    } else if (appStore.getState().geolocationState === 'error') {
      appStore.clearGeolocationFeedback();
    }

    try {
      const position = await deps.requestPosition();
      if (currentSeq !== requestSeq) return { kind: 'busy' };

      const result = findNearestBranch(position, branches);
      if (!result) {
        throw new Error('No hay sucursales activas configuradas.');
      }

      if (mustKeepSelection(trigger, revisionAtStart)) {
        const message = describeKept(appStore.getSelectedBranch(), result);
        appStore.setGeolocationKept(result.ranked, message);
        return { kind: 'kept', message };
      }

      const message = describeSelection(result, position.accuracyMeters);
      appStore.setGeolocationSuccess(result.nearest.branch, result.ranked, message);
      return { kind: 'selected', message };
    } catch (err) {
      if (currentSeq !== requestSeq) return { kind: 'busy' };
      const { message } = mapGeolocationError(err);
      if (trigger === 'auto') {
        appStore.clearGeolocationFeedback();
      } else {
        appStore.setGeolocationError(message);
      }
      return { kind: 'failed', message };
    } finally {
      if (currentSeq === requestSeq) {
        isDetecting = false;
      }
    }
  };

  return { detect };
}

const MODAL_ID_KEY = '__otterModalId';

function stateRecord(state: unknown): Record<string, unknown> {
    return state !== null && typeof state === 'object' ? (state as Record<string, unknown>) : {};
}

/** Read the dialog history entry id from a `history.state` value, if present. */
export function getModalStateId(state: unknown): number | null {
    const value = stateRecord(state)[MODAL_ID_KEY];
    return typeof value === 'number' ? value : null;
}

/** Return `state` tagged with a dialog history entry id, preserving any existing fields. */
export function withModalStateId(state: unknown, id: number): Record<string, unknown> {
    return { ...stateRecord(state), [MODAL_ID_KEY]: id };
}

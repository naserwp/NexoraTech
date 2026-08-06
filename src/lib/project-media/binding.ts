import type { ProjectMediaSlot } from "./config";
import { isUuid } from "./validation";

const bindingPattern =
  /^pm\.([0-9a-f-]{36})\.(cover|thumbnail)\.([0-9a-f-]{36})$/i;

export function createProjectMediaBinding(input: {
  projectId: string;
  slot: ProjectMediaSlot;
  requestId: string;
}) {
  return `pm.${input.projectId}.${input.slot}.${input.requestId}`.toLowerCase();
}

export function parseProjectMediaBinding(value: string) {
  const match = value.match(bindingPattern);
  if (!match || !isUuid(match[1]) || !isUuid(match[3])) return null;
  return {
    projectId: match[1].toLowerCase(),
    slot: match[2] as ProjectMediaSlot,
    requestId: match[3].toLowerCase(),
  };
}

export function createPrivateMediaPaths(input: {
  sessionId: string;
  sourceObjectId: string;
  sanitizedObjectId: string;
  sourceExtension: string;
}) {
  return {
    sourcePath:
      `pending/${input.sessionId}/${input.sourceObjectId}.${input.sourceExtension}`.toLowerCase(),
    sanitizedPath:
      `pending/${input.sessionId}/${input.sanitizedObjectId}.webp`.toLowerCase(),
  };
}

export function createPublicMediaPath(sha256: string) {
  return `projects/${sha256.slice(0, 2)}/${sha256}.webp`;
}

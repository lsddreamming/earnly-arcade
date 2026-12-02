import {readdir, rm} from 'node:fs/promises';
import path from 'node:path';

const studioPreviewName = /^(?:earnly-studio[.-]|studio-)/;

export function isStudioPreviewAsset(name) {
  return studioPreviewName.test(name);
}

export async function removeStudioPreviewAssets(directory) {
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    if (entry.isFile() && isStudioPreviewAsset(entry.name)) {
      await rm(path.join(directory,entry.name));
    }
  }
}

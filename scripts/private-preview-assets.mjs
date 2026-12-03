import {readdir, rm} from 'node:fs/promises';
import path from 'node:path';

const privatePreviewName = /^(?:earnly-studio[.-]|studio-|earnly-realms[.-]|realms[.-])/;

export function isPrivatePreviewAsset(name) {
  return privatePreviewName.test(name);
}

export async function removePrivatePreviewAssets(directory) {
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    if (entry.isFile() && isPrivatePreviewAsset(entry.name)) {
      await rm(path.join(directory,entry.name));
    }
  }
}

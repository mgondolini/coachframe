import "server-only";

import * as authRepository from "@/server/repositories/auth.repository";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as clientsRepository from "@/server/repositories/clients.repository";
import * as profilesRepository from "@/server/repositories/profiles.repository";
import { type CurrentUser, getCurrentUser } from "@/server/services/auth.service";

export type ProfileView = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
};

/** URL firmato dell'avatar dell'utente, o null. */
export async function getAvatarUrl(user: Pick<CurrentUser, "avatarPath">): Promise<string | null> {
  if (!user.avatarPath) return null;
  const urls = await avatarsRepository.createSignedAvatarUrls([user.avatarPath]);
  return urls.get(user.avatarPath) ?? null;
}

export async function getProfileView(user: CurrentUser): Promise<ProfileView> {
  const [avatarUrl, client] = await Promise.all([
    getAvatarUrl(user),
    user.role === "client" ? clientsRepository.getOwnClient(user.id) : null,
  ]);
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: client?.phone ?? null,
    avatarUrl,
  };
}

export async function updateNames(user: CurrentUser, firstName: string, lastName: string) {
  await profilesRepository.updateOwnProfile(user.id, {
    first_name: firstName,
    last_name: lastName,
  });
}

/** Nuova foto: carica la nuova, aggiorna il profilo, poi toglie la vecchia. */
export async function replaceAvatar(user: CurrentUser, file: Blob, contentType: string) {
  const path = await avatarsRepository.uploadOwnAvatar(user.id, file, contentType);
  try {
    await profilesRepository.updateOwnProfile(user.id, { avatar_path: path });
  } catch (error) {
    await avatarsRepository.removeOwnAvatar(path);
    throw error;
  }
  if (user.avatarPath && user.avatarPath !== path) {
    await avatarsRepository.removeOwnAvatar(user.avatarPath);
  }
}

export async function changeEmail(email: string, siteUrl: string) {
  return authRepository.updateEmail(email, `${siteUrl}/auth/confirm`);
}

export { getCurrentUser };

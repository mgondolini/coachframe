import {
  AVATAR_MAX_BYTES,
  NOTE_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  MODULE_TITLE_MAX_LENGTH,
  MODULE_DESCRIPTION_MAX_LENGTH,
  VIDEO_TITLE_MAX_LENGTH,
  VIDEO_NOTE_MAX_LENGTH,
  TOPIC_NAME_MAX_LENGTH,
  POST_MAX_LENGTH,
  POST_TOPICS_MAX,
  COMMENT_MAX_LENGTH,
  MENTIONS_MAX,
} from "@/lib/constants";

/** Valori dei segnaposto nei messaggi d'errore, es. {min} in validation.passwordTooShort. */
export const ERROR_VALUES = {
  passwordMin: PASSWORD_MIN_LENGTH,
  noteMax: NOTE_MAX_LENGTH,
  avatarMaxMb: AVATAR_MAX_BYTES / (1024 * 1024),
  moduleTitleMax: MODULE_TITLE_MAX_LENGTH,
  moduleDescriptionMax: MODULE_DESCRIPTION_MAX_LENGTH,
  videoTitleMax: VIDEO_TITLE_MAX_LENGTH,
  videoNoteMax: VIDEO_NOTE_MAX_LENGTH,
  topicNameMax: TOPIC_NAME_MAX_LENGTH,
  postMax: POST_MAX_LENGTH,
  postTopicsMax: POST_TOPICS_MAX,
  commentMax: COMMENT_MAX_LENGTH,
  mentionsMax: MENTIONS_MAX,
};

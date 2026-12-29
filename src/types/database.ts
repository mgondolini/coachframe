
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "app_name": string,"created_at": string,"id": string,"logo_path": string | null,"singleton": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_name"?: string,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"singleton"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "app_name"?: string,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"singleton"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"chat_reports": {
                  Row: {
                    "conversation_id": string,"created_at": string,"id": string,"reason": string,"reporter_id": string | null,"resolved_at": string | null,"resolved_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"created_at"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null
                  }
                  Update: {
                    "conversation_id"?: string,"created_at"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_reports_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"client_coaches": {
                  Row: {
                    "client_id": string,"coach_id": string,"created_at": string,"created_by": string | null,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"coach_id": string,"created_at"?: string,"created_by"?: string | null,"topic_id": string
                  }
                  Update: {
                    "client_id"?: string,"coach_id"?: string,"created_at"?: string,"created_by"?: string | null,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_coaches_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_coaches_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients_staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_coaches_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_coaches_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_coaches_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"client_events": {
                  Row: {
                    "actor_id": string | null,"client_id": string,"created_at": string,"details": NonNullable<Json>,"id": string,"type": Database["public"]['Enums']["client_event_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"client_id": string,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"type": Database["public"]['Enums']["client_event_type"]
                  }
                  Update: {
                    "actor_id"?: string | null,"client_id"?: string,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"type"?: Database["public"]['Enums']["client_event_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_events_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_events_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients_staff"
      referencedColumns: ["id"]
    }
                  ]
                },"client_invites": {
                  Row: {
                    "client_id": string,"created_at": string,"created_by": string | null,"expires_at": string,"id": string,"revoked_at": string | null,"sent_at": string,"token_hash": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"revoked_at"?: string | null,"sent_at"?: string,"token_hash": string,"used_at"?: string | null
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"sent_at"?: string,"token_hash"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_invites_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_invites_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients_staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "account_status": Database["public"]['Enums']["client_account_status"],"activated_at": string | null,"birth_date": string | null,"created_at": string,"created_by": string | null,"email": string | null,"first_name": string,"id": string,"internal_note": string,"last_name": string,"phase": Database["public"]['Enums']["client_phase"] | null,"phase_stopped_at": string | null,"phone": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_status"?: Database["public"]['Enums']["client_account_status"],"activated_at"?: string | null,"birth_date"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"first_name": string,"id"?: string,"internal_note"?: string,"last_name"?: string,"phase"?: Database["public"]['Enums']["client_phase"] | null,"phase_stopped_at"?: string | null,"phone": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "account_status"?: Database["public"]['Enums']["client_account_status"],"activated_at"?: string | null,"birth_date"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"first_name"?: string,"id"?: string,"internal_note"?: string,"last_name"?: string,"phase"?: Database["public"]['Enums']["client_phase"] | null,"phase_stopped_at"?: string | null,"phone"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clients_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"coach_topics": {
                  Row: {
                    "coach_id": string,"created_at": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"created_at"?: string,"topic_id": string
                  }
                  Update: {
                    "coach_id"?: string,"created_at"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "coach_topics_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coach_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"deleted_at": string | null,"deleted_by": string | null,"edited_at": string | null,"id": string,"parent_id": string | null,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"edited_at"?: string | null,"id"?: string,"parent_id"?: string | null,"post_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"edited_at"?: string | null,"id"?: string,"parent_id"?: string | null,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"conversation_members": {
                  Row: {
                    "conversation_id": string,"created_at": string,"last_read_at": string,"muted": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"created_at"?: string,"last_read_at"?: string,"muted"?: boolean,"user_id": string
                  }
                  Update: {
                    "conversation_id"?: string,"created_at"?: string,"last_read_at"?: string,"muted"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_members_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "client_id": string | null,"coach_id": string | null,"created_at": string,"created_by": string | null,"direct_key": string | null,"id": string,"last_message_at": string | null,"title": string | null,"type": Database["public"]['Enums']["conversation_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"coach_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"direct_key"?: string | null,"id"?: string,"last_message_at"?: string | null,"title"?: string | null,"type": Database["public"]['Enums']["conversation_type"]
                  }
                  Update: {
                    "client_id"?: string | null,"coach_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"direct_key"?: string | null,"id"?: string,"last_message_at"?: string | null,"title"?: string | null,"type"?: Database["public"]['Enums']["conversation_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients_staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"mentions": {
                  Row: {
                    "author_id": string,"comment_id": string | null,"created_at": string,"id": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"post_id": string,"user_id": string
                  }
                  Update: {
                    "author_id"?: string,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mentions_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mentions_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mentions_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mentions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "attachment_name": string | null,"attachment_path": string | null,"attachment_size": number | null,"attachment_type": string | null,"body": string,"conversation_id": string,"created_at": string,"id": string,"sender_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_name"?: string | null,"attachment_path"?: string | null,"attachment_size"?: number | null,"attachment_type"?: string | null,"body"?: string,"conversation_id": string,"created_at"?: string,"id"?: string,"sender_id"?: string | null
                  }
                  Update: {
                    "attachment_name"?: string | null,"attachment_path"?: string | null,"attachment_size"?: number | null,"attachment_type"?: string | null,"body"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"sender_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"module_access": {
                  Row: {
                    "client_id": string,"module_id": string,"unlocked_at": string,"unlocked_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"module_id": string,"unlocked_at"?: string,"unlocked_by"?: string | null
                  }
                  Update: {
                    "client_id"?: string,"module_id"?: string,"unlocked_at"?: string,"unlocked_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "module_access_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "module_access_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients_staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "module_access_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "module_access_unlocked_by_fkey"
      columns: ["unlocked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"modules": {
                  Row: {
                    "always_included": boolean,"created_at": string,"created_by": string | null,"description": string,"id": string,"parent_id": string | null,"position": number,"title": string,"topic_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "always_included"?: boolean,"created_at"?: string,"created_by"?: string | null,"description"?: string,"id"?: string,"parent_id"?: string | null,"position"?: number,"title": string,"topic_id"?: string | null
                  }
                  Update: {
                    "always_included"?: boolean,"created_at"?: string,"created_by"?: string | null,"description"?: string,"id"?: string,"parent_id"?: string | null,"position"?: number,"title"?: string,"topic_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "modules_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "modules_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "modules_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "chat_messages": boolean,"mentions_comments": boolean,"new_videos": boolean,"unlocked_modules": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chat_messages"?: boolean,"mentions_comments"?: boolean,"new_videos"?: boolean,"unlocked_modules"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "chat_messages"?: boolean,"mentions_comments"?: boolean,"new_videos"?: boolean,"unlocked_modules"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"id": string,"link": string,"pushed_at": string | null,"read_at": string | null,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"link": string,"pushed_at"?: string | null,"read_at"?: string | null,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"link"?: string,"pushed_at"?: string | null,"read_at"?: string | null,"type"?: Database["public"]['Enums']["notification_type"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"post_images": {
                  Row: {
                    "created_at": string,"path": string,"position": number,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"path": string,"position": number,"post_id": string
                  }
                  Update: {
                    "created_at"?: string,"path"?: string,"position"?: number,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_images_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_topics": {
                  Row: {
                    "post_id": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "post_id": string,"topic_id": string
                  }
                  Update: {
                    "post_id"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_topics_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "author_id": string,"body": string,"body_doc": Json | null,"created_at": string,"deleted_at": string | null,"deleted_by": string | null,"edited_at": string | null,"id": string,"pinned_at": string | null,"pinned_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"body_doc"?: Json | null,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"edited_at"?: string | null,"id"?: string,"pinned_at"?: string | null,"pinned_by"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"body_doc"?: Json | null,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"edited_at"?: string | null,"id"?: string,"pinned_at"?: string | null,"pinned_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_pinned_by_fkey"
      columns: ["pinned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"email": string,"first_name": string,"id": string,"last_name": string,"last_seen_at": string | null,"phone": string | null,"privacy_accepted_at": string | null,"role": Database["public"]['Enums']["user_role"],"status": Database["public"]['Enums']["account_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"email": string,"first_name"?: string,"id": string,"last_name"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"privacy_accepted_at"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"email"?: string,"first_name"?: string,"id"?: string,"last_name"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"privacy_accepted_at"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"device_name": string,"endpoint": string,"id": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"device_name"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"device_name"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reactions": {
                  Row: {
                    "comment_id": string | null,"created_at": string,"id": string,"post_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id"?: string | null,"created_at"?: string,"id"?: string,"post_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "comment_id"?: string | null,"created_at"?: string,"id"?: string,"post_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reactions_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_invites": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"first_name": string,"id": string,"last_name": string,"phone": string,"revoked_at": string | null,"role": Database["public"]['Enums']["user_role"],"sent_at": string,"token_hash": string,"used_at": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at": string,"first_name": string,"id"?: string,"last_name": string,"phone": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["user_role"],"sent_at"?: string,"token_hash": string,"used_at"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"first_name"?: string,"id"?: string,"last_name"?: string,"phone"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"sent_at"?: string,"token_hash"?: string,"used_at"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_invites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"topics": {
                  Row: {
                    "archived": boolean,"color": string,"created_at": string,"created_by": string | null,"id": string,"name": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"color": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"position"?: number
                  }
                  Update: {
                    "archived"?: boolean,"color"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "topics_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"video_views": {
                  Row: {
                    "client_id": string,"completed": boolean,"first_opened_at": string,"last_position_seconds": number,"updated_at": string,"video_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"completed"?: boolean,"first_opened_at"?: string,"last_position_seconds"?: number,"updated_at"?: string,"video_id": string
                  }
                  Update: {
                    "client_id"?: string,"completed"?: boolean,"first_opened_at"?: string,"last_position_seconds"?: number,"updated_at"?: string,"video_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "video_views_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "video_views_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients_staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "video_views_video_id_fkey"
      columns: ["video_id"]
isOneToOne: false
      referencedRelation: "videos"
      referencedColumns: ["id"]
    }
                  ]
                },"videos": {
                  Row: {
                    "created_at": string,"created_by": string | null,"duration_seconds": number | null,"id": string,"is_welcome": boolean,"module_id": string,"note": Json | null,"position": number,"published_at": string | null,"status": Database["public"]['Enums']["video_status"],"thumbnail_url": string | null,"title": string,"updated_at": string,"updated_by": string | null,"youtube_channel": string,"youtube_id": string,"youtube_title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"duration_seconds"?: number | null,"id"?: string,"is_welcome"?: boolean,"module_id": string,"note"?: Json | null,"position"?: number,"published_at"?: string | null,"status"?: Database["public"]['Enums']["video_status"],"thumbnail_url"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null,"youtube_channel"?: string,"youtube_id": string,"youtube_title"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"duration_seconds"?: number | null,"id"?: string,"is_welcome"?: boolean,"module_id"?: string,"note"?: Json | null,"position"?: number,"published_at"?: string | null,"status"?: Database["public"]['Enums']["video_status"],"thumbnail_url"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"youtube_channel"?: string,"youtube_id"?: string,"youtube_title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "videos_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "videos_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "videos_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "clients_staff": {
                  Row: {
                    "account_status": Database["public"]['Enums']["client_account_status"],"activated_at": string | null,"birth_date": string | null,"created_at": string,"created_by": string | null,"email": string | null,"first_name": string,"id": string,"internal_note": string | null,"last_name": string,"phase": Database["public"]['Enums']["client_phase"] | null,"phase_stopped_at": string | null,"phone": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "account_status"?: Database["public"]['Enums']["client_account_status"] | null,"activated_at"?: string | null,"birth_date"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"email"?: string | null,"first_name"?: string | null,"id"?: string | null,"internal_note"?: never,"last_name"?: string | null,"phase"?: Database["public"]['Enums']["client_phase"] | null,"phase_stopped_at"?: string | null,"phone"?: string | null,"updated_at"?: string | null,"user_id"?: string | null
                         }
                        Update: {
                           "account_status"?: Database["public"]['Enums']["client_account_status"] | null,"activated_at"?: string | null,"birth_date"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"email"?: string | null,"first_name"?: string | null,"id"?: string | null,"internal_note"?: never,"last_name"?: string | null,"phase"?: Database["public"]['Enums']["client_phase"] | null,"phase_stopped_at"?: string | null,"phone"?: string | null,"updated_at"?: string | null,"user_id"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "clients_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clients_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "activate_client_invite":
{ Args: { "p_avatar_path": string,"p_email": string,"p_first_name": string,"p_last_name": string,"p_token_hash": string,"p_user_id": string }; Returns: string
                           },
"activate_staff_invite":
{ Args: { "p_avatar_path": string,"p_first_name": string,"p_last_name": string,"p_token_hash": string,"p_user_id": string }; Returns: Database["public"]['Enums']["user_role"]
                           },
"board_comments":
{ Args: { "p_comment_id"?: string,"p_post_ids"?: (string)[],"p_top_limit"?: number }; Returns: {
              "author_avatar_path": string,"author_first_name": string,"author_id": string,"author_is_staff": boolean,"author_last_name": string,"body": string,"created_at": string,"edited_at": string,"id": string,"like_count": number,"liked": boolean,"mentioned": Json,"parent_id": string,"post_id": string
            }[]
                           },
"chat_candidates":
{ Args: { "p_limit"?: number,"p_query"?: string }; Returns: {
              "avatar_path": string,"conversation_id": string,"first_name": string,"id": string,"is_staff": boolean,"last_name": string
            }[]
                           },
"chat_members":
{ Args: { "p_conversation_id": string }; Returns: {
              "avatar_path": string,"first_name": string,"is_staff": boolean,"last_name": string,"user_id": string
            }[]
                           },
"chat_messages":
{ Args: { "p_before_at"?: string,"p_before_id"?: string,"p_conversation_id": string,"p_limit"?: number,"p_message_id"?: string }; Returns: {
              "attachment_name": string,"attachment_path": string,"attachment_size": number,"attachment_type": string,"body": string,"created_at": string,"id": string,"sender_avatar_path": string,"sender_first_name": string,"sender_id": string,"sender_is_staff": boolean,"sender_last_name": string
            }[]
                           },
"chat_report_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "conversation_id": string,"conversation_title": string,"conversation_type": Database["public"]['Enums']["conversation_type"],"created_at": string,"id": string,"members": Json,"reason": string,"reporter_first_name": string,"reporter_id": string,"reporter_last_name": string,"resolved_at": string
            }[]
                           },
"chat_unread_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"claim_pending_push":
{ Args: { "p_limit"?: number }; Returns: {
              "auth": string,"endpoint": string,"link": string,"notification_id": string,"p256dh": string,"role": Database["public"]['Enums']["user_role"],"type": Database["public"]['Enums']["notification_type"]
            }[]
                           },
"client_progress_summary":
{ Args: Record<PropertyKey, never>; Returns: {
              "client_id": string,"seen_videos": number,"total_modules": number,"total_videos": number,"unlocked_modules": number
            }[]
                           },
"create_client":
{ Args: { "p_email"?: string,"p_expires_at"?: string,"p_first_name": string,"p_last_name": string,"p_phone": string,"p_token_hash"?: string }; Returns: string
                           },
"create_client_invite":
{ Args: { "p_client_id": string,"p_expires_at": string,"p_token_hash": string }; Returns: undefined
                           },
"create_comment":
{ Args: { "p_body": string,"p_mention_ids"?: (string)[],"p_parent_id"?: string,"p_post_id": string }; Returns: string
                           },
"create_group_chat":
{ Args: { "p_member_ids"?: (string)[],"p_title": string,"p_type": Database["public"]['Enums']["conversation_type"] }; Returns: string
                           },
"create_post":
{ Args: { "p_body": string,"p_body_doc"?: Json,"p_image_paths"?: (string)[],"p_mention_ids"?: (string)[],"p_topic_ids": (string)[] }; Returns: string
                           },
"create_staff_invite":
{ Args: { "p_expires_at": string,"p_first_name": string,"p_last_name": string,"p_phone": string,"p_role": Database["public"]['Enums']["user_role"],"p_token_hash": string }; Returns: string
                           },
"delete_comment":
{ Args: { "p_comment_id": string }; Returns: undefined
                           },
"delete_post":
{ Args: { "p_post_id": string }; Returns: undefined
                           },
"delete_push_subscription":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"feed_posts":
{ Args: { "p_before_at"?: string,"p_before_id"?: string,"p_limit"?: number,"p_pinned"?: boolean,"p_post_id"?: string,"p_topic_id"?: string }; Returns: {
              "author_avatar_path": string,"author_first_name": string,"author_id": string,"author_is_staff": boolean,"author_last_name": string,"body": string,"body_doc": Json,"comment_count": number,"created_at": string,"edited_at": string,"id": string,"image_paths": (string)[],"like_count": number,"liked": boolean,"mentioned": Json,"pinned_at": string,"topic_ids": (string)[]
            }[]
                           },
"is_member":
{ Args: { "conversation_id": string }; Returns: boolean
                           },
"latest_coach_message":
{ Args: Record<PropertyKey, never>; Returns: {
              "conversation_id": string,"message_id": string
            }[]
                           },
"mark_conversation_read":
{ Args: { "p_conversation_id": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (string)[] }; Returns: undefined
                           },
"mention_candidates":
{ Args: { "p_limit"?: number,"p_query"?: string }; Returns: {
              "avatar_path": string,"first_name": string,"id": string,"is_staff": boolean,"last_name": string
            }[]
                           },
"module_audience_count":
{ Args: { "p_module_id": string }; Returns: number
                           },
"my_board_access":
{ Args: Record<PropertyKey, never>; Returns: {
              "can_post": boolean,"can_read": boolean,"read_until": string
            }[]
                           },
"my_coaches":
{ Args: Record<PropertyKey, never>; Returns: {
              "avatar_path": string,"first_name": string,"last_name": string,"phone": string,"topic_color": string,"topic_id": string,"topic_name": string
            }[]
                           },
"my_conversations":
{ Args: { "p_conversation_id"?: string }; Returns: {
              "coach_id": string,"created_at": string,"id": string,"last_body": string,"last_has_attachment": boolean,"last_message_at": string,"last_sender_first_name": string,"last_sender_id": string,"member_count": number,"muted": boolean,"peer_avatar_path": string,"peer_first_name": string,"peer_id": string,"peer_is_staff": boolean,"peer_last_name": string,"peer_last_read_at": string,"read_only_reason": string,"title": string,"topic_ids": (string)[],"topic_names": (string)[],"type": Database["public"]['Enums']["conversation_type"],"unread_count": number
            }[]
                           },
"my_mentions":
{ Args: { "p_limit"?: number }; Returns: {
              "author_avatar_path": string,"author_first_name": string,"author_last_name": string,"comment_id": string,"created_at": string,"id": string,"post_id": string
            }[]
                           },
"notify_new_video":
{ Args: { "p_video_id": string }; Returns: number
                           },
"post_topic_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "posts": number,"topic_id": string
            }[]
                           },
"remove_client_coach":
{ Args: { "p_client_id": string,"p_topic_id": string }; Returns: undefined
                           },
"renew_staff_invite":
{ Args: { "p_expires_at": string,"p_invite_id": string,"p_token_hash": string }; Returns: string
                           },
"reorder_modules":
{ Args: { "p_ids": (string)[],"p_parent_id": string }; Returns: undefined
                           },
"reorder_topics":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"reorder_videos":
{ Args: { "p_ids": (string)[],"p_module_id": string }; Returns: undefined
                           },
"report_conversation":
{ Args: { "p_conversation_id": string,"p_reason"?: string }; Returns: undefined
                           },
"resolve_chat_report":
{ Args: { "p_report_id": string }; Returns: undefined
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_device_name"?: string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"save_video_progress":
{ Args: { "p_duration"?: number,"p_position"?: number,"p_video_id": string }; Returns: undefined
                           },
"search_chat_messages":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "body": string,"conversation_id": string,"created_at": string,"message_id": string
            }[]
                           },
"set_client_account_disabled":
{ Args: { "p_actor_id": string,"p_client_id": string,"p_disabled": boolean }; Returns: string
                           },
"set_client_coach":
{ Args: { "p_client_id": string,"p_coach_id": string,"p_topic_id": string }; Returns: undefined
                           },
"set_client_phase":
{ Args: { "p_client_id": string,"p_phase": Database["public"]['Enums']["client_phase"] }; Returns: undefined
                           },
"set_coach_topics":
{ Args: { "p_coach_id": string,"p_topic_ids": (string)[] }; Returns: undefined
                           },
"set_conversation_muted":
{ Args: { "p_conversation_id": string,"p_muted": boolean }; Returns: undefined
                           },
"set_liked":
{ Args: { "p_comment_id"?: string,"p_liked": boolean,"p_post_id"?: string }; Returns: undefined
                           },
"set_module_access":
{ Args: { "p_client_id": string,"p_module_id": string,"p_unlocked": boolean }; Returns: number
                           },
"set_post_pinned":
{ Args: { "p_pinned": boolean,"p_post_id": string }; Returns: undefined
                           },
"set_post_topics":
{ Args: { "p_post_id": string,"p_topic_ids": (string)[] }; Returns: undefined
                           },
"set_staff_disabled":
{ Args: { "p_actor_id": string,"p_disabled": boolean,"p_user_id": string }; Returns: undefined
                           },
"start_direct_chat":
{ Args: { "user_id": string }; Returns: string
                           },
"unlock_all_modules":
{ Args: { "p_client_id": string }; Returns: number
                           },
"update_client_details":
{ Args: { "p_birth_date": string,"p_client_id": string,"p_email": string,"p_first_name": string,"p_last_name": string,"p_phone": string }; Returns: string
                           },
"update_client_note":
{ Args: { "p_client_id": string,"p_note": string }; Returns: undefined
                           },
"update_comment":
{ Args: { "p_body": string,"p_comment_id": string,"p_mention_ids"?: (string)[] }; Returns: undefined
                           },
"update_group_chat":
{ Args: { "p_conversation_id": string,"p_member_ids"?: (string)[],"p_title": string }; Returns: undefined
                           },
"update_post":
{ Args: { "p_body": string,"p_body_doc"?: Json,"p_image_paths"?: (string)[],"p_mention_ids"?: (string)[],"p_post_id": string,"p_topic_ids": (string)[] }; Returns: undefined
                           },
"use_password_invite":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"video_open_counts":
{ Args: { "p_module_id": string }; Returns: {
              "clients": number,"video_id": string
            }[]
                           }
          }
          Enums: {
            "account_status": "active"|"disabled","client_account_status": "to_invite"|"invited"|"active"|"disabled","client_event_type": "created"|"invite_sent"|"activated"|"phase_changed"|"coach_changed"|"module_unlocked"|"module_locked"|"details_updated"|"note_updated"|"account_disabled"|"account_enabled"|"password_reset","client_phase": "in_progress"|"paused"|"completed","conversation_type": "coach"|"direct"|"group"|"announcements","notification_type": "mention"|"post_comment"|"chat_message"|"chat_report"|"new_video"|"module_unlocked","user_role": "admin"|"coach"|"client","video_status": "published"|"draft"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "account_status": ["active", "disabled"],"client_account_status": ["to_invite", "invited", "active", "disabled"],"client_event_type": ["created", "invite_sent", "activated", "phase_changed", "coach_changed", "module_unlocked", "module_locked", "details_updated", "note_updated", "account_disabled", "account_enabled", "password_reset"],"client_phase": ["in_progress", "paused", "completed"],"conversation_type": ["coach", "direct", "group", "announcements"],"notification_type": ["mention", "post_comment", "chat_message", "chat_report", "new_video", "module_unlocked"],"user_role": ["admin", "coach", "client"],"video_status": ["published", "draft"]
          }
        }
} as const

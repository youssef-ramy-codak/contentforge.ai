export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "billing_checkout_sessions": {
                  Row: {
                    "amount_cents": number,"billing_interval": string,"created_at": string,"currency": string,"failure_reason": string | null,"id": string,"merchant_order_id": string,"paymob_order_id": string | null,"paymob_transaction_id": string | null,"plan_id": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"billing_interval": string,"created_at"?: string,"currency"?: string,"failure_reason"?: string | null,"id"?: string,"merchant_order_id": string,"paymob_order_id"?: string | null,"paymob_transaction_id"?: string | null,"plan_id": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"billing_interval"?: string,"created_at"?: string,"currency"?: string,"failure_reason"?: string | null,"id"?: string,"merchant_order_id"?: string,"paymob_order_id"?: string | null,"paymob_transaction_id"?: string | null,"plan_id"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_checkout_sessions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "subscription_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"id": string,"is_favorite": boolean,"model_used": string | null,"output_language": string,"provider_used": string | null,"title": string | null,"tool_settings": NonNullable<Json>,"tool_type": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_favorite"?: boolean,"model_used"?: string | null,"output_language": string,"provider_used"?: string | null,"title"?: string | null,"tool_settings"?: NonNullable<Json>,"tool_type": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_favorite"?: boolean,"model_used"?: string | null,"output_language"?: string,"provider_used"?: string | null,"title"?: string | null,"tool_settings"?: NonNullable<Json>,"tool_type"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"favorites": {
                  Row: {
                    "conversation_id": string,"created_at": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"created_at"?: string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "conversation_id"?: string,"created_at"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "content": string,"conversation_id": string,"created_at": string,"id": string,"role": string,"tokens_used": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"conversation_id": string,"created_at"?: string,"id"?: string,"role": string,"tokens_used"?: number | null
                  }
                  Update: {
                    "content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"role"?: string,"tokens_used"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_connections": {
                  Row: {
                    "access_token_encrypted": string,"created_at": string,"id": string,"last_error": string | null,"platform": string,"platform_account_avatar_url": string | null,"platform_account_id": string,"platform_account_name": string | null,"refresh_token_encrypted": string | null,"scopes": (string)[] | null,"status": string,"token_expires_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token_encrypted": string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"platform": string,"platform_account_avatar_url"?: string | null,"platform_account_id": string,"platform_account_name"?: string | null,"refresh_token_encrypted"?: string | null,"scopes"?: (string)[] | null,"status"?: string,"token_expires_at"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "access_token_encrypted"?: string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"platform"?: string,"platform_account_avatar_url"?: string | null,"platform_account_id"?: string,"platform_account_name"?: string | null,"refresh_token_encrypted"?: string | null,"scopes"?: (string)[] | null,"status"?: string,"token_expires_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"publish_oauth_states": {
                  Row: { "code_verifier_encrypted": string,"consumed_at": string | null,"created_at": string,"expires_at": string,"id": string,"platform": string,"state_hash": string,"user_id": string }
                  ComputedFields: never
                  Insert: { "code_verifier_encrypted": string,"consumed_at"?: string | null,"created_at"?: string,"expires_at": string,"id"?: string,"platform": string,"state_hash": string,"user_id": string }
                  Update: { "code_verifier_encrypted"?: string,"consumed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"platform"?: string,"state_hash"?: string,"user_id"?: string }
                  Relationships: []
                },"post_platform_targets": {
                  Row: {
                    "attempt_id": string | null,"comment_pending": boolean,"connection_id": string,"created_at": string,"custom_caption": string | null,"error_message": string | null,"external_comment_id": string | null,"id": string,"platform": string,"platform_post_id": string | null,"platform_post_url": string | null,"post_id": string,"publish_options": NonNullable<Json>,"published_at": string | null,"retry_count": number,"status": string,"thumbnail_error": string | null,"thumbnail_status": string,"unknown_reason": string | null,"upload_session_encrypted": string | null,"upload_offset": number,"upload_total_bytes": number | null,"upload_mime_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id"?: string | null,"comment_pending"?: boolean,"connection_id": string,"created_at"?: string,"custom_caption"?: string | null,"error_message"?: string | null,"external_comment_id"?: string | null,"id"?: string,"platform": string,"platform_post_id"?: string | null,"platform_post_url"?: string | null,"post_id": string,"publish_options"?: NonNullable<Json>,"published_at"?: string | null,"retry_count"?: number,"status"?: string,"thumbnail_error"?: string | null,"thumbnail_status"?: string,"unknown_reason"?: string | null,"upload_session_encrypted"?: string | null,"upload_offset"?: number,"upload_total_bytes"?: number | null,"upload_mime_type"?: string | null
                  }
                  Update: {
                    "attempt_id"?: string | null,"comment_pending"?: boolean,"connection_id"?: string,"created_at"?: string,"custom_caption"?: string | null,"error_message"?: string | null,"external_comment_id"?: string | null,"id"?: string,"platform"?: string,"platform_post_id"?: string | null,"platform_post_url"?: string | null,"post_id"?: string,"publish_options"?: NonNullable<Json>,"published_at"?: string | null,"retry_count"?: number,"status"?: string,"thumbnail_error"?: string | null,"thumbnail_status"?: string,"unknown_reason"?: string | null,"upload_session_encrypted"?: string | null,"upload_offset"?: number,"upload_total_bytes"?: number | null,"upload_mime_type"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_platform_targets_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "platform_connections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_platform_targets_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "platform_connections_safe"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_platform_targets_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "publishing_posts"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"full_name": string | null,"id": string,"preferred_language": string,"theme": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"full_name"?: string | null,"id": string,"preferred_language"?: string,"theme"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"full_name"?: string | null,"id"?: string,"preferred_language"?: string,"theme"?: string
                  }
                  Relationships: [
                    
                  ]
                },"publish_events": {
                  Row: {
                    "at": string,"id": string,"request_summary": NonNullable<Json>,"response_summary": NonNullable<Json>,"status": string,"step": string,"target_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"id"?: string,"request_summary"?: NonNullable<Json>,"response_summary"?: NonNullable<Json>,"status": string,"step": string,"target_id": string
                  }
                  Update: {
                    "at"?: string,"id"?: string,"request_summary"?: NonNullable<Json>,"response_summary"?: NonNullable<Json>,"status"?: string,"step"?: string,"target_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "publish_events_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "post_platform_targets"
      referencedColumns: ["id"]
    }
                  ]
                },"publishing_jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"id": string,"lease_expires_at": string | null,"locked_at": string | null,"max_attempts": number,"post_platform_target_id": string,"run_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"lease_expires_at"?: string | null,"locked_at"?: string | null,"max_attempts"?: number,"post_platform_target_id": string,"run_at"?: string,"status"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"lease_expires_at"?: string | null,"locked_at"?: string | null,"max_attempts"?: number,"post_platform_target_id"?: string,"run_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "publishing_jobs_post_platform_target_id_fkey"
      columns: ["post_platform_target_id"]
isOneToOne: false
      referencedRelation: "post_platform_targets"
      referencedColumns: ["id"]
    }
                  ]
                },"publishing_posts": {
                  Row: {
                    "base_caption": string | null,"created_at": string,"first_comment_text": string | null,"id": string,"media_type": string | null,"media_url": string | null,"scheduled_at": string | null,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_caption"?: string | null,"created_at"?: string,"first_comment_text"?: string | null,"id"?: string,"media_type"?: string | null,"media_url"?: string | null,"scheduled_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "base_caption"?: string | null,"created_at"?: string,"first_comment_text"?: string | null,"id"?: string,"media_type"?: string | null,"media_url"?: string | null,"scheduled_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscription_plans": {
                  Row: {
                    "annual_price_cents": number,"features": NonNullable<Json>,"id": string,"max_saved_providers": number,"monthly_generation_limit": number | null,"monthly_price_cents": number,"name": string,"paymob_plan_id_annual": string | null,"paymob_plan_id_monthly": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "annual_price_cents": number,"features"?: NonNullable<Json>,"id": string,"max_saved_providers": number,"monthly_generation_limit"?: number | null,"monthly_price_cents": number,"name": string,"paymob_plan_id_annual"?: string | null,"paymob_plan_id_monthly"?: string | null
                  }
                  Update: {
                    "annual_price_cents"?: number,"features"?: NonNullable<Json>,"id"?: string,"max_saved_providers"?: number,"monthly_generation_limit"?: number | null,"monthly_price_cents"?: number,"name"?: string,"paymob_plan_id_annual"?: string | null,"paymob_plan_id_monthly"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "billing_interval": string,"created_at": string,"current_period_end": string | null,"current_period_start": string | null,"id": string,"paymob_customer_id": string | null,"paymob_subscription_id": string | null,"paymob_transaction_id": string | null,"plan_id": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_interval": string,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"paymob_customer_id"?: string | null,"paymob_subscription_id"?: string | null,"paymob_transaction_id"?: string | null,"plan_id": string,"status": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "billing_interval"?: string,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"paymob_customer_id"?: string | null,"paymob_subscription_id"?: string | null,"paymob_transaction_id"?: string | null,"plan_id"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "subscription_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"usage_counters": {
                  Row: {
                    "generations_count": number,"id": string,"period_start": string,"title_suggestions_count": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "generations_count"?: number,"id"?: string,"period_start": string,"title_suggestions_count"?: number,"user_id": string
                  }
                  Update: {
                    "generations_count"?: number,"id"?: string,"period_start"?: string,"title_suggestions_count"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_providers": {
                  Row: {
                    "created_at": string,"default_model": string | null,"encrypted_key": string,"id": string,"is_default": boolean,"key_last4": string,"last_validated_at": string | null,"provider": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_model"?: string | null,"encrypted_key": string,"id"?: string,"is_default"?: boolean,"key_last4"?: string,"last_validated_at"?: string | null,"provider": string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"default_model"?: string | null,"encrypted_key"?: string,"id"?: string,"is_default"?: boolean,"key_last4"?: string,"last_validated_at"?: string | null,"provider"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "platform_connections_safe": {
                  Row: {
                    "created_at": string,"id": string,"last_error": string | null,"platform": string,"platform_account_avatar_url": string | null,"platform_account_id": string,"platform_account_name": string | null,"scopes": (string)[] | null,"status": string,"token_expires_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                           "created_at"?: string | null,"id"?: string | null,"last_error"?: string | null,"platform"?: string | null,"platform_account_avatar_url"?: string | null,"platform_account_id"?: string | null,"platform_account_name"?: string | null,"scopes"?: (string)[] | null,"status"?: string | null,"token_expires_at"?: string | null,"updated_at"?: string | null,"user_id"?: string | null
                         }
                        Update: {
                           "created_at"?: string | null,"id"?: string | null,"last_error"?: string | null,"platform"?: string | null,"platform_account_avatar_url"?: string | null,"platform_account_id"?: string | null,"platform_account_name"?: string | null,"scopes"?: (string)[] | null,"status"?: string | null,"token_expires_at"?: string | null,"updated_at"?: string | null,"user_id"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"user_providers_safe": {
                  Row: {
                    "created_at": string,"default_model": string | null,"id": string,"is_default": boolean,"key_last4": string,"last_validated_at": string | null,"provider": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                           "created_at"?: string | null,"default_model"?: string | null,"id"?: string | null,"is_default"?: boolean | null,"key_last4"?: string | null,"last_validated_at"?: string | null,"provider"?: string | null,"status"?: string | null,"user_id"?: string | null
                         }
                        Update: {
                           "created_at"?: string | null,"default_model"?: string | null,"id"?: string | null,"is_default"?: boolean | null,"key_last4"?: string | null,"last_validated_at"?: string | null,"provider"?: string | null,"status"?: string | null,"user_id"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "activate_paymob_checkout":
{ Args: { "p_checkout_session_id": string,"p_paymob_transaction_id": string,"p_period_end": string,"p_period_start": string }; Returns: boolean
                           },
"claim_next_publish_job":
{ Args: Record<PropertyKey, never>; Returns: {
              "attempts": number,
"created_at": string,
"id": string,
"lease_expires_at": string | null,
"locked_at": string | null,
"max_attempts": number,
"post_platform_target_id": string,
"run_at": string,
"status": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "publishing_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_publish_job":
{ Args: { "p_job_id"?: string | null }; Returns: {
              "attempts": number,"created_at": string,"id": string,"lease_expires_at": string | null,"locked_at": string | null,"max_attempts": number,"post_platform_target_id": string,"run_at": string,"status": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "publishing_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"consume_publish_oauth_state":
{ Args: { "p_state_hash": string,"p_platform": string }; Returns: { "user_id": string,"code_verifier_encrypted": string }[]
                           },
"transition_publish_target":
{ Args: { "p_target_id": string,"p_expected_statuses": string[],"p_next_status": string,"p_fields": Json,"p_step": string,"p_event_status": string,"p_request_summary"?: Json,"p_response_summary"?: Json }; Returns: boolean
                           },
"get_pending_publishing_jobs":
{ Args: { "limit_count"?: number }; Returns: {
              "attempts": number,"created_at": string,"id": string,"locked_at": string,"max_attempts": number,"post_platform_target_id": string,"run_at": string,"status": string
            }[]
                           },
"increment_title_usage":
{ Args: { "p_period_start": string,"p_user_id": string }; Returns: undefined
                           },
"increment_usage":
{ Args: { "p_period_start": string,"p_user_id": string }; Returns: undefined
                           },
"lock_publishing_job":
{ Args: { "job_id": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"storage": {
          Tables: {
            "bucket_lifecycle_states": {
                  Row: {
                    "bucket_id": string,"claim_id": string | null,"claim_until": string | null,"continuation": Json | null,"failure_count": number,"generation": string | null,"last_completed_at": string | null,"last_error": Json | null,"last_result": Json | null,"last_started_at": string | null,"last_success_at": string | null,"next_run_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket_id": string,"claim_id"?: string | null,"claim_until"?: string | null,"continuation"?: Json | null,"failure_count"?: number,"generation"?: string | null,"last_completed_at"?: string | null,"last_error"?: Json | null,"last_result"?: Json | null,"last_started_at"?: string | null,"last_success_at"?: string | null,"next_run_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "bucket_id"?: string,"claim_id"?: string | null,"claim_until"?: string | null,"continuation"?: Json | null,"failure_count"?: number,"generation"?: string | null,"last_completed_at"?: string | null,"last_error"?: Json | null,"last_result"?: Json | null,"last_started_at"?: string | null,"last_success_at"?: string | null,"next_run_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bucket_lifecycle_states_bucket_id_fkey"
      columns: ["bucket_id"]
isOneToOne: true
      referencedRelation: "buckets"
      referencedColumns: ["id"]
    }
                  ]
                },"buckets": {
                  Row: {
                    "allowed_mime_types": (string)[] | null,"avif_autodetection": boolean | null,"created_at": string | null,"file_size_limit": number | null,"id": string,"lifecycle_configuration": Json | null,"lifecycle_configuration_generation": string | null,"name": string,"owner": string | null,"owner_id": string | null,"public": boolean | null,"type": Database["storage"]['Enums']["buckettype"],"updated_at": string | null,"versioning_status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_mime_types"?: (string)[] | null,"avif_autodetection"?: boolean | null,"created_at"?: string | null,"file_size_limit"?: number | null,"id": string,"lifecycle_configuration"?: Json | null,"lifecycle_configuration_generation"?: string | null,"name": string,"owner"?: string | null,"owner_id"?: string | null,"public"?: boolean | null,"type"?: Database["storage"]['Enums']["buckettype"],"updated_at"?: string | null,"versioning_status"?: string
                  }
                  Update: {
                    "allowed_mime_types"?: (string)[] | null,"avif_autodetection"?: boolean | null,"created_at"?: string | null,"file_size_limit"?: number | null,"id"?: string,"lifecycle_configuration"?: Json | null,"lifecycle_configuration_generation"?: string | null,"name"?: string,"owner"?: string | null,"owner_id"?: string | null,"public"?: boolean | null,"type"?: Database["storage"]['Enums']["buckettype"],"updated_at"?: string | null,"versioning_status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"buckets_analytics": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"format": string,"id": string,"name": string,"type": Database["storage"]['Enums']["buckettype"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"format"?: string,"id"?: string,"name": string,"type"?: Database["storage"]['Enums']["buckettype"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"format"?: string,"id"?: string,"name"?: string,"type"?: Database["storage"]['Enums']["buckettype"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"buckets_vectors": {
                  Row: {
                    "created_at": string,"id": string,"type": Database["storage"]['Enums']["buckettype"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"type"?: Database["storage"]['Enums']["buckettype"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"type"?: Database["storage"]['Enums']["buckettype"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lifecycle_abandoned_artifacts": {
                  Row: {
                    "attempted_at": string,"bucket_id": string,"key": string,"name": string,"version": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempted_at"?: string,"bucket_id": string,"key": string,"name": string,"version"?: string | null
                  }
                  Update: {
                    "attempted_at"?: string,"bucket_id"?: string,"key"?: string,"name"?: string,"version"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"migrations": {
                  Row: {
                    "executed_at": string | null,"hash": string,"id": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "executed_at"?: string | null,"hash": string,"id": number,"name": string
                  }
                  Update: {
                    "executed_at"?: string | null,"hash"?: string,"id"?: number,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"objects": {
                  Row: {
                    "archived_at": string | null,"bucket_id": string | null,"created_at": string | null,"id": string,"is_delete_marker": boolean,"is_versioned": boolean,"last_accessed_at": string | null,"metadata": Json | null,"name": string | null,"owner": string | null,"owner_id": string | null,"path_tokens": (string)[] | null,"updated_at": string | null,"user_metadata": Json | null,"version": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"bucket_id"?: string | null,"created_at"?: string | null,"id"?: string,"is_delete_marker"?: boolean,"is_versioned"?: boolean,"last_accessed_at"?: string | null,"metadata"?: Json | null,"name"?: string | null,"owner"?: string | null,"owner_id"?: string | null,"path_tokens"?: never,"updated_at"?: string | null,"user_metadata"?: Json | null,"version"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"bucket_id"?: string | null,"created_at"?: string | null,"id"?: string,"is_delete_marker"?: boolean,"is_versioned"?: boolean,"last_accessed_at"?: string | null,"metadata"?: Json | null,"name"?: string | null,"owner"?: string | null,"owner_id"?: string | null,"path_tokens"?: never,"updated_at"?: string | null,"user_metadata"?: Json | null,"version"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "objects_bucketId_fkey"
      columns: ["bucket_id"]
isOneToOne: false
      referencedRelation: "buckets"
      referencedColumns: ["id"]
    }
                  ]
                },"s3_multipart_uploads": {
                  Row: {
                    "bucket_id": string,"created_at": string,"id": string,"in_progress_size": number,"key": string,"metadata": Json | null,"owner_id": string | null,"upload_signature": string,"user_metadata": Json | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket_id": string,"created_at"?: string,"id": string,"in_progress_size"?: number,"key": string,"metadata"?: Json | null,"owner_id"?: string | null,"upload_signature": string,"user_metadata"?: Json | null,"version": string
                  }
                  Update: {
                    "bucket_id"?: string,"created_at"?: string,"id"?: string,"in_progress_size"?: number,"key"?: string,"metadata"?: Json | null,"owner_id"?: string | null,"upload_signature"?: string,"user_metadata"?: Json | null,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "s3_multipart_uploads_bucket_id_fkey"
      columns: ["bucket_id"]
isOneToOne: false
      referencedRelation: "buckets"
      referencedColumns: ["id"]
    }
                  ]
                },"s3_multipart_uploads_parts": {
                  Row: {
                    "bucket_id": string,"created_at": string,"etag": string,"id": string,"key": string,"owner_id": string | null,"part_number": number,"size": number,"upload_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket_id": string,"created_at"?: string,"etag": string,"id"?: string,"key": string,"owner_id"?: string | null,"part_number": number,"size"?: number,"upload_id": string,"version": string
                  }
                  Update: {
                    "bucket_id"?: string,"created_at"?: string,"etag"?: string,"id"?: string,"key"?: string,"owner_id"?: string | null,"part_number"?: number,"size"?: number,"upload_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "s3_multipart_uploads_parts_bucket_id_fkey"
      columns: ["bucket_id"]
isOneToOne: false
      referencedRelation: "buckets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "s3_multipart_uploads_parts_upload_id_fkey"
      columns: ["upload_id"]
isOneToOne: false
      referencedRelation: "s3_multipart_uploads"
      referencedColumns: ["id"]
    }
                  ]
                },"vector_indexes": {
                  Row: {
                    "bucket_id": string,"created_at": string,"data_type": string,"dimension": number,"distance_metric": string,"id": string,"metadata_configuration": Json | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket_id": string,"created_at"?: string,"data_type": string,"dimension": number,"distance_metric": string,"id"?: string,"metadata_configuration"?: Json | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "bucket_id"?: string,"created_at"?: string,"data_type"?: string,"dimension"?: number,"distance_metric"?: string,"id"?: string,"metadata_configuration"?: Json | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vector_indexes_bucket_id_fkey"
      columns: ["bucket_id"]
isOneToOne: false
      referencedRelation: "buckets_vectors"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "allow_any_operation":
{ Args: { "expected_operations": (string)[] }; Returns: boolean
                           },
"allow_only_operation":
{ Args: { "expected_operation": string }; Returns: boolean
                           },
"can_insert_object":
{ Args: { "bucketid": string,"metadata": Json,"name": string,"owner": string }; Returns: undefined
                           },
"delete_lifecycle_objects":
{ Args: { "object_ids": (string)[] }; Returns: {
              "id": string,"is_delete_marker": boolean,"metadata": Json
            }[]
                           },
"extension":
{ Args: { "name": string }; Returns: string
                           },
"filename":
{ Args: { "name": string }; Returns: string
                           },
"foldername":
{ Args: { "name": string }; Returns: (string)[]
                           },
"get_common_prefix":
{ Args: { "p_delimiter": string,"p_key": string,"p_prefix": string }; Returns: string
                           },
"get_size_by_bucket":
{ Args: { "delete_markers"?: string,"noncurrent_versions"?: string }; Returns: {
              "bucket_id": string,"size": number
            }[]
                           },
"list_multipart_uploads_with_delimiter":
{ Args: { "bucket_id": string,"delimiter_param": string,"max_keys"?: number,"next_key_token"?: string,"next_upload_token"?: string,"prefix_param": string,"raw_prefix_param"?: string }; Returns: {
              "created_at": string,"id": string,"key": string
            }[]
                           },
"list_objects_with_delimiter":
{ Args: { "_bucket_id": string,"delete_markers"?: string,"delimiter_param": string,"max_keys"?: number,"next_token"?: string,"next_token_archived_at"?: string,"next_token_version"?: string,"noncurrent_versions"?: string,"prefix_param": string,"sort_order"?: string,"start_after"?: string }; Returns: {
              "archived_at": string,"created_at": string,"id": string,"is_delete_marker": boolean,"is_versioned": boolean,"last_accessed_at": string,"metadata": Json,"name": string,"updated_at": string,"version": string
            }[]
                           },
"operation":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"reconcile_lifecycle_state":
{ Args: { "policy_changed": boolean,"target_bucket_id": string }; Returns: undefined
                           },
"search":
{ Args: { "bucketname": string,"delete_markers"?: string,"levels"?: number,"limits"?: number,"noncurrent_versions"?: string,"offsets"?: number,"prefix": string,"search"?: string,"sortcolumn"?: string,"sortorder"?: string }; Returns: {
              "archived_at": string,"created_at": string,"id": string,"is_delete_marker": boolean,"is_versioned": boolean,"last_accessed_at": string,"metadata": Json,"name": string,"updated_at": string,"version": string
            }[]
                           },
"search_by_timestamp":
{ Args: { "delete_markers"?: string,"noncurrent_versions"?: string,"p_bucket_id": string,"p_level": number,"p_limit": number,"p_prefix": string,"p_sort_column": string,"p_sort_column_after": string,"p_sort_order": string,"p_start_after": string,"p_start_after_version"?: string }; Returns: {
              "archived_at": string,"created_at": string,"id": string,"is_delete_marker": boolean,"is_versioned": boolean,"key": string,"last_accessed_at": string,"metadata": Json,"name": string,"updated_at": string,"version": string
            }[]
                           },
"search_v2":
{ Args: { "bucket_name": string,"delete_markers"?: string,"levels"?: number,"limits"?: number,"noncurrent_versions"?: string,"prefix": string,"sort_column"?: string,"sort_column_after"?: string,"sort_order"?: string,"start_after"?: string,"start_after_archived_at"?: string,"start_after_is_continuation"?: boolean,"start_after_version"?: string }; Returns: {
              "archived_at": string,"created_at": string,"id": string,"is_delete_marker": boolean,"is_versioned": boolean,"key": string,"last_accessed_at": string,"metadata": Json,"name": string,"updated_at": string,"version": string
            }[]
                           }
          }
          Enums: {
            "buckettype": "STANDARD"|"ANALYTICS"|"VECTOR"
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
            
          }
        },"storage": {
          Enums: {
            "buckettype": ["STANDARD", "ANALYTICS", "VECTOR"]
          }
        }
} as const

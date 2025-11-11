# API Documentation

| Endpoint                                       | Input Schema                                     | Output Schema                                         |
| ---------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------- |
| **Conversations**                              |                                                  |                                                       |
| `POST /chat`                                   | `ConversationCreate` (user_id, title)            | `ConversationRead` (id, user_id, title, created_at)   |
| `GET /chats`                                   | (user_id from auth)                              | `List[ConversationRead]`                              |
| `GET /chat/{conversation_id}`                  | (conversation_id from path)                      | `ConversationRead`                                    |
| `PUT /chat/{conversation_id}`                  | `ConversationUpdate` (title)                     | `ConversationRead`                                    |
| `DELETE /chat/{conversation_id}`               | (conversation_id from path)                      | `{"status": "success"}`                               |
| **Messages**                                   |                                                  |                                                       |
| `GET /chat/{conversation_id}/messages`         | (conversation_id from path)                      | `List[MessageRead]`                                   |
| `PUT /chat/{conversation_id}/message/{message_id}` | `MessageUpdate` (content)                        | `MessageRead`                                         |
| `DELETE /chat/{conversation_id}/message/{message_id}` | (conversation_id, message_id from path)          | `{"status": "success"}`                               |
| **Documents**                                  |                                                  |                                                       |
| `POST /doc/upload`                             | `List[UploadFile]`                               | `StreamingResponse`                                   |
| `GET /docs`                                    | (user_id from auth)                              | `List[DocumentRead]`                                  |
| `GET /doc/{document_id}`                       | (document_id from path)                          | `DocumentRead`                                        |
| `PUT /doc/{document_id}`                       | `DocumentUpdate` (metadata)                      | `DocumentRead`                                        |
| `DELETE /doc/delete/{id}`                      | (id from path)                                   | `{"status": "success"}`                               |
| **Chat**                                       |                                                  |                                                       |
| `/ask`                                         | `MessageCreate` (content, document_ids)          | `StreamingResponse`                                   |


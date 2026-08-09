/**
 * Shared domain contracts for KakiSteps SG.
 *
 * Every structure that crosses an API boundary — REST, WebSocket, or model
 * output — is defined here as a Zod schema first, with the TypeScript type
 * inferred from it. The frontend and backend never maintain duplicate shapes.
 */

// Core enums
export * from './schemas/common.js'
export * from './schemas/verdict.js'
export * from './schemas/action-analysis.js'
export * from './schemas/whatsapp.js'
export * from './schemas/alert.js'
export * from './schemas/rest.js'
export * from './schemas/realtime.js'

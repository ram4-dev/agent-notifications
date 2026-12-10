#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { Client } from '@agent-notifications/core'
import { buildServer, startChannel } from './tools.js'

const client = Client.fromEnv()
const server: McpServer = buildServer(client)
await server.connect(new StdioServerTransport())
if (process.env.AN_CHANNEL_POLL !== 'off') startChannel(server, client, Number(process.env.AN_POLL_SECONDS || 20) * 1000)

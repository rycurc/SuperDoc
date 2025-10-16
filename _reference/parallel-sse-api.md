Stream Task Run Events
Streams events for a task run.

Returns a stream of events showing progress updates and state changes for the task run.

For task runs that did not have enable_events set to true during creation, the frequency of events will be reduced.

GET
/
v1beta
/
tasks
/
runs
/
{run_id}
/
events

Try it
Authorizations
​
x-api-key
stringheaderrequired
Path Parameters
​
run_id
stringrequired
Response

____


# TaskRunProgressStatsEvent
A progress update for a task run.

​
type
enum<string>required
Event type; always 'task_run.progress_stats'.

Available options:
Title	Const
Type	task_run.progress_stats
​
source_stats
objectrequired
Source stats describing progress so far.
Source stats for a task run.

Hide child attributes

​
source_stats.num_sources_considered
integer | nullrequired
Number of sources considered in processing the task.

​
source_stats.num_sources_read
integer | nullrequired
Number of sources read in processing the task.

​
source_stats.sources_read_sample
string[] | nullrequired
A sample of URLs of sources read in processing the task.


# TaskRunProgressMessageEvent
A message for a task run progress update.

​
type
enum<string>required
Event type; always starts with 'task_run.progress_msg'.

Available options: task_run.progress_msg.plan, task_run.progress_msg.search, task_run.progress_msg.result, task_run.progress_msg.tool_call, task_run.progress_msg.exec_status
​
message
stringrequired
Progress update message.

​
timestamp
string | nullrequired
Timestamp of the message.

# TaskRunEvent
Event when a task run transitions to a non-active status.

May indicate completion, cancellation, or failure.

​
type
enum<string>required
Event type; always 'task_run.state'.

Available options:
Title	Const
Type	task_run.state
​
event_id
string | nullrequired
Cursor to resume the event stream. Always empty for non Task Group runs.

​
run
objectrequired
Task run object.
Status of a task run.

Hide child attributes

​
run.run_id
stringrequired
ID of the task run.

Examples:
"trun_e0083b6aac0544eb8686e8d2a76533d2"
​
run.status
enum<string>required
Status of the run.

Available options: queued, action_required, running, completed, failed, cancelling, cancelled
Examples:
"queued""action_required""running""completed""failed""cancelling""cancelled"
​
run.is_active
booleanrequired
Whether the run is currently active, i.e. status is one of {'cancelling', 'queued', 'running'}.

​
run.processor
stringrequired
Processor used for the run.

Examples:
"base"
​
run.created_at
string | nullrequired
Timestamp of the creation of the task, as an RFC 3339 string.

Examples:
"2025-04-24T18:56:22.513132Z"
​
run.modified_at
string | nullrequired
Timestamp of the last modification to the task, as an RFC 3339 string.

Examples:
"2025-04-24T18:56:22.513132Z"
​
run.warnings
Warning · object[] | null
Warnings for the run, if any.

Hide child attributes

​
type
enum<string>required
Type of warning. Note that adding new warning types is considered a backward-compatible change.

Available options: spec_validation_warning, input_validation_warning, warning
Examples:
"spec_validation_warning""input_validation_warning"
​
message
stringrequired
Human-readable message.

​
detail
object | null
Optional detail supporting the warning.

Examples:
[]
​
run.error
object | null
Error for the run, present only if status is 'failed'.
An error message.

Hide child attributes

​
run.error.ref_id
stringrequired
Reference ID for the error.

​
run.error.message
stringrequired
Human-readable message.

​
run.error.detail
object | null
Optional detail supporting the error.

​
run.metadata
object | null
User-provided metadata stored with the run.

Hide child attributes

​
run.metadata.{key}

string
Examples:
{}
​
run.taskgroup_id
string | null
ID of the taskgroup to which the run belongs.

​
input
object | null
Input to the run; included only if requested.
Task run input with additional beta fields.

Hide child attributes

​
input.input

string
required
Input to the task, either text or a JSON object.

Examples:
"What was the GDP of France in 2023?""{\"country\": \"France\", \"year\": 2023}"
​
input.processor
stringrequired
Processor to use for the task.

Examples:
"base"
​
input.task_spec
object | null
Task specification. If unspecified, defaults to auto output schema.
Specification for a task.

Auto output schemas can be specified by setting output_schema={"type":"auto"}. Not
specifying a TaskSpec is the same as setting an auto output schema.

For convenience bare strings are also accepted as input or output schemas.

Hide child attributes

​
input.task_spec.output_schema

JsonSchema · object
required
JSON schema or text fully describing the desired output from the task. Descriptions of output fields will determine the form and content of the response. A bare string is equivalent to a text schema with the same description.
JSON schema for a task input or output.

Hide child attributes

​
input.task_spec.output_schema.json_schema
objectrequired
A JSON Schema object. Only a subset of JSON Schema is supported.

Examples:
{
  "additionalProperties": false,
  "properties": {
    "gdp": {
      "description": "GDP in USD for the year, formatted like '$3.1 trillion (2023)'",
      "type": "string"
    }
  },
  "required": ["gdp"],
  "type": "object"
}
​
input.task_spec.output_schema.type
enum<string>default:json
The type of schema being defined. Always json.

Available options:
Title	Const
Type	json
​
input.task_spec.input_schema

string | null
Optional JSON schema or text description of expected input to the task. A bare string is equivalent to a text schema with the same description.

​
input.metadata
object | null
User-provided metadata stored with the run. Keys and values must be strings with a maximum length of 16 and 512 characters respectively.

Hide child attributes

​
input.metadata.{key}

string
​
input.source_policy
object | null
Optional source policy governing preferred and disallowed domains in web search results.
Source policy for web search results.

This policy governs which sources are allowed/disallowed in results.

Hide child attributes

​
input.source_policy.include_domains
string[]
List of domains to restrict the results to. If specified, only sources from these domains will be included.

Examples:
"wikipedia.org""usa.gov"
​
input.source_policy.exclude_domains
string[]
List of domains to exclude from results. If specified, sources from these domains will be excluded.

Examples:
"reddit.com""x.com"
​
input.mcp_servers
McpServer · object[] | null
Optional list of MCP servers to use for the run.
To enable this feature in your requests, specify events-sse-2025-07-24 as one of the values in parallel-beta header (for API calls) or betas param (for the SDKs).

Hide child attributes

​
url
stringrequired
URL of the MCP server.

​
name
stringrequired
Name of the MCP server.

​
type
enum<string>default:url
Type of MCP server being configured. Always url.

Available options:
Title	Const
Type	url
​
headers
object | null
Headers for the MCP server.

Hide child attributes

​
headers.{key}
string<password>
​
allowed_tools
string[] | null
List of allowed tools for the MCP server.

​
input.enable_events
boolean | null
Controls tracking of task run execution progress. When set to true, progress events are recorded and can be accessed via the Task Run events endpoint. When false, no progress events are tracked. Note that progress tracking cannot be enabled after a run has been created. The flag is set to true by default for premium processors (pro and above).
To enable this feature in your requests, specify events-sse-2025-07-24 as one of the values in parallel-beta header (for API calls) or betas param (for the SDKs).

​
input.webhook
object | null
Callback URL (webhook endpoint) that will receive an HTTP POST when the run completes.
This feature is not available via the Python SDK. To enable this feature in your API requests, specify the parallel-beta header with webhook-2025-08-12 value.
Webhooks for Task Runs.

Hide child attributes

​
input.webhook.url
stringrequired
URL for the webhook.

​
input.webhook.event_types
enum<string>[]
Event types to send the webhook notifications for.

Hide child attributes

​
enum<string>
Available options:
Title	Const
task_run.status

__
output
object | null
Output from the run; included only if requested and if status == completed.
Output from a task that returns text.

## TaskRunTextOutput
Hide child attributes

​
output.basis
FieldBasis · object[]required
Basis for the output. The basis has a single field 'output'.

Hide child attributes

​
field
stringrequired
Name of the output field.

​
reasoning
stringrequired
Reasoning for the output field.

​
citations
Citation · object[]
List of citations supporting the output field.

Show child attributes

​
confidence
string | null
Confidence level for the output field. Only certain processors provide confidence levels.

Examples:
"low""medium""high"
​
output.type
enum<string>required
The type of output being returned, as determined by the output schema of the task spec.

Available options:
Title	Const
Type	text
​
output.content
stringrequired
Text output from the task.

​
output.beta_fields
object | null
Additional fields from beta features used in this task run. When beta features are specified during both task run creation and result retrieval, this field will be empty and instead the relevant beta attributes will be directly included in the BetaTaskRunJsonOutput or corresponding output type. However, if beta features were specified during task run creation but not during result retrieval, this field will contain the dump of fields from those beta features.
Each key represents the beta feature version (one amongst parallel-beta headers) and the values correspond to the beta feature attributes, if any. For now, only MCP server beta features have attributes. For example, {mcp-server-2025-07-17: [{'server_name':'mcp_server', 'tool_call_id': 'tc_123', ...}]}}

## TaskRunJsonOutput
output.basis
FieldBasis · object[]required
Basis for each top-level field in the JSON output.

Hide child attributes

​
field
stringrequired
Name of the output field.

​
reasoning
stringrequired
Reasoning for the output field.

​
citations
Citation · object[]
List of citations supporting the output field.

Hide child attributes

​
url
stringrequired
URL of the citation.

​
title
string | null
Title of the citation.

​
excerpts
string[] | null
Excerpts from the citation supporting the output. Only certain processors provide excerpts.

​
confidence
string | null
Confidence level for the output field. Only certain processors provide confidence levels.

Examples:
"low""medium""high"
​
output.type
enum<string>required
The type of output being returned, as determined by the output schema of the task spec.

Available options:
Title	Const
Type	json
​
output.content
objectrequired
Output from the task as a native JSON object, as determined by the output schema of the task spec.

​
output.beta_fields
object | null
Additional fields from beta features used in this task run. When beta features are specified during both task run creation and result retrieval, this field will be empty and instead the relevant beta attributes will be directly included in the BetaTaskRunJsonOutput or corresponding output type. However, if beta features were specified during task run creation but not during result retrieval, this field will contain the dump of fields from those beta features.
Each key represents the beta feature version (one amongst parallel-beta headers) and the values correspond to the beta feature attributes, if any. For now, only MCP server beta features have attributes. For example, {mcp-server-2025-07-17: [{'server_name':'mcp_server', 'tool_call_id': 'tc_123', ...}]}}

​
output.output_schema
object | null
Output schema for the Task Run. Populated only if the task was executed with an auto schema.


# ErrorEvent
Event indicating an error.

​
type
enum<string>required
Event type; always 'error'.

Available options:
Title	Const
Type	error
​
error
objectrequired
Error.
An error message.

Hide child attributes

​
error.ref_id
stringrequired
Reference ID for the error.

​
error.message
stringrequired
Human-readable message.

​
error.detail
object | null
Optional detail supporting the error.

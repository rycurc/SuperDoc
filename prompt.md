I've been working on creating a repo template, that makes it really easy for coding agents like yourself to develop apps with certain functionality. This involves pre-scaffolding out a set of packages with helpers, thin wrappers around SDKs, focused + dense documentation, catching / preventing common mistakes, and usage patterns that mesh with our existing chosen techstack. I previously set this up for the Vercel AI SDK, as you can see at packages/ai -- if you do (and you should) look at packages/ai/AGENTS.md and packages/ai/*/AGENTS.md, you'll get a sense of how we scaffolded this out.

Basically, we created helpers and patterns that made it really easy to implement the Vercel AI SDK - with streaming + stream resume, persistence, and durable retries - using NextJS, InstantDB (a client side database with a sync engine), Trigger (with telemetry), etc... This makes it possible to spin up apps with extreme ease, without making consistent mistakes. We now are working on doing the same thing for Parallel, a web research and search API with 3 core functions:

- Search (simple searches, returns URLs + blurbs)
- Research Tasks (deep research tasks, returns answers -- either in structured data or text)
- FindAll Tasks (deep research to "find all" of some kind of query, setting constraints and targeted enrichments)

We have implemented a working solution for all three of these using NextJS, Trigger, and InstantDB -- we have full persistence, streaming and webhook support where applicable, and a responsive and functional UI. We're able to see each of the tasks as they are in progress, finish, error, etc..., which creates an excellent user experience.

I now want to take our quick and dirty implementation of these three things and help me brainstorm / make a plan to scaffold out a set of packages that make it possible for us to re-implement any of these workflows with EASE. The goal here is to create an opinionated wrapper, but enable someone to build anything. We can build helpers and abstractions, and export the plumbing for anyone to use to build their own as well. We should also think heavily about patterns and best practices for building these workflows.

Take a look at our implementation of these workflows, in packages/trigger/parallel AND how we have to interact with them on the frontend (e.g., hooks to latch onto stream, common types and validators, documentation on spec shapes, stream error handling (see the Abort stream useEffect, etc..), and our database schema, the instant.schema.ts file in the packages/instantdb folder.

Ultimately, I want to scaffold out a set of packages that makes sense for Parallel (it doesn't have to follow the same structure as AI). The end outcome should be that a developer should be able to build the default implementation VERY quickly, but should also be able to build their own custom implementation very easily.

A couple notes:

- Even though we've gone super general in this app and named things like "parallelTasks" in our database, we should follow more closely the pattern of the AI SDK implementation; creating domain specific tables that seperate out logical groups of parallel tasks. We don't have to break everything out into domain specific tables (like founderParallelTasks, companyParallelTasks, etc..), and should use our discretion (especially since the output of all parallel tasks looks the same), we just want to make sure we optimize for the kinds of queries we want to make. For founders and companies, for example, this might mean making a single startupParallelTasks table that hosts all the runs for founders and companies, and then has links to where the output data is kept

- That last sentence is also very important! Right now, we have output tables specific to parallel tasks. Instead, we should consider the parallel tasks table we create more as acitivity monitoring, and less as data storage. In the founders / companies cases listed above, we should ACTUALLY store founders in a founders table, companies in a companies table, etc.. and just have a backlink to the parallel task they came from. We don't need to store the exact output format as parallel, we just need it for provenance. We should also always pair our domain specific parallel tasks table to a citations table, though.

- Do your best to align these same above ^ principles to how we do FindAll and search. Remember, the parallel associated tables are mostly for making a responsive UI where we demonstrate to the user the status of their work, and less for storing data (which should get manifested in their own domain specific entity tables), as possible. This is most aligned with the parallelStructuredOutputs table (we intentionally avoid domain-specific naming here)

- We should call out that there may be some cases where we want to do this differently (for example, if the user wants to specify the output format through the UI, and it isn't fixed). In these cases, we should go down a different path, likely storing JSON payloads and config seperately.

- For findall, we should call out both patterns (locking / specifying an output schema / constraints upfront VS using the natural language processing endpoint)

- Make sure we think about how we can make implementing the Trigger lifecycle events (onCancel, onFailure, onSuccess, etc...) really easy also

- While the adapters pattern was fine for the AI SDK implementation, I think we need something more flexible here. We can generally imagine that the parallel related tables might look the same, but creating the right links and pushing data to their specific tables might warrant a more specific solution.

On that point (VERY IMPORTANT): **As a pattern, I generally prefer helpers and requiring explicit implementation rather than handling things behind the scenes**

For example: this means that we could export a bunch of utils to making pushing to the db really easy, but we shouldn't do it implicitly behind the scenes, hiding away what's happening. Adapters get really close to this, and we could probably come up with a more sensible implementation that is a bit more opt in. I essentially far prefer helpers etc.. and INSTRUCTIONS / PATTERNS rather than hard requirements (except in cases where something will always look the same)

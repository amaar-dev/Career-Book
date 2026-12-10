# Source acknowledgements

Career Ops by Santiago Fernández de Valderrama is the functional reference for the scanner and the source of the public employer names and board URLs in data/employers.json. Career Book implements its own client. It does not read any local Career Ops files at runtime.

The fallback board identifiers in data/directories.json come from the 26 November 2026 cache of [Job Board Aggregator](https://github.com/Riley-Dorrington/job-board-aggregator) used by Career Ops. They cover four directories. Invalid Workday tenant identifiers have been removed. Presence in a directory does not establish that a board is active.

The MIT license below applies to the respective materials.

MIT License

Copyright (c) 2026 Santiago Fernández de Valderrama

Copyright (c) 2026 Riley Dorrington

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Career Ops provider port

The files in `data/sources/career-ops` retain Career Ops provider parsing and
request logic from revision `328b789d` under the MIT notice above. Career Book
supplies the router, app search preferences, a portable URL implementation and
a bounded fetch transport. The app runs independently of Career Ops. The
`data/source-catalog.json` starter entries use public examples and board
configuration from Career Ops. They contain no user profile or application data.

The registry contains 111 of the 115 modules. The current exceptions are
listed in `data/sources/unavailable.json`, which also records two separate
browser scanners. Some ports need an employer URL or employer-specific
configuration. Native and browser compatibility can differ for providers
that depend on cross-origin requests, session cookies or Web Crypto.

The app tries a rotating subset of the starter catalog during each refresh.
After seven days, it refreshes while the app is active or on the next app
resume. It keeps cached results during a network failure. Saved jobs are
stored independently.

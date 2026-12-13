# Security

Please [report a vulnerability privately](https://github.com/DolphinMiner/your-game-room/security/advisories/new). Keep security details out of public issues and pull requests. Avoid including ROMs, save data, personal artwork or credentials.

Include the affected revision, browser and operating system, the observed impact, and a minimal reproduction with synthetic data when possible.

## Local files

Keep the development and preview servers on loopback. The local shelf is for a single user on their own device. For a hosted site, deploy a clean static build and serve the [isolation headers](README.md#development). Never serve the project root, the Git directory or an entire home directory.

Anyone who can read the repository can read tracked files and reachable history. A Git ignore pattern only affects new untracked files. See [Releasing](docs/RELEASING.md) before changing visibility.

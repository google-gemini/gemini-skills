# Installer and CLI execution — Security Controls

Pin a reviewed release. Download and inspect the installer before execution; verify a publisher checksum/signature when available. Avoid piping unreviewed network content to a shell. Keep credentials in OS keychain or secret manager, never in shell history or command arguments. Treat --debug, verbose HTTP output, subprocess environments, and generated artifacts as sensitive. Run with least privilege in a dedicated working directory.

See the repository-level [Security Hardening Baseline](../../SECURITY_HARDENING.md) for shared controls, residual risks, and verification commands.

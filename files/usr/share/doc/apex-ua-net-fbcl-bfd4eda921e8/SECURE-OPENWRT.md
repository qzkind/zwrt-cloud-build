# OpenWrt secure client

## Delivery scope

This is a LuCI router plugin, not a Flutter desktop/mobile UI. Bot builds three
CPU families: x86_64 (amd64), AArch64 (arm64), ARMv7 (armv7/ARMv8 32-bit userspace).
MIPS and ARMv5 are not enabled in this first release. Cross-compilation does not
certify a physical router; real hardware and firewall testing remain required.

Native packages use official SDK 24.10.0 (opkg/IPK) and 25.12.0 (APK):

| Family | SDK target | Other package architecture variants |
| --- | --- | --- |
| amd64 | x86/64 | Use matching native package |
| arm64 | mediatek/filogic | Use portable archive if SDK package architecture differs |
| armv7 | ipq40xx/generic | Use portable archive if SDK package architecture differs |

The SDK creates package metadata; no `--force-architecture`, renamed APK/IPK,
or architecture=all is used for native binaries. Portable install.sh verifies
the CPU, OpenWrt/UCI/procd, dependencies, free storage, RAM, and executable binary
before copying files. The current 128 MB RAM check is a provisional floor, not a
performance guarantee. 512 MB or more is recommended for larger subscriptions.

## Install and use

1. In Bot select the saved Xboard site. Keep its existing APXS keys and each
   enabled client certificate. Configure at least one signed OSS source.
2. Select OpenWrt. Download the artifact for your CPU and firmware/package type.
3. Install a matching native package with the router's package manager. Or extract
   the CPU-matched tar.gz in /tmp, then run `sh install.sh` as root. Install missing
   dependencies from the firmware's own feeds; do not install another kernel's
   kmod packages. Portable installations also require luci-base/luci-compat.
   Install luci-ssl separately if HTTPS access to LuCI is wanted.
4. Open LuCI over HTTP or HTTPS > Services > the site's client. Log in, then start proxy.
   Login fetches signed OSS, authenticates and fetches account information; it does
   not issue a subscription token or download nodes. Signed OSS controls routing.
5. The responsive dashboard provides account/traffic, connection, mode, LAN
   settings, node selection/delay and website actions. Automatic groups stay
   automatic. Theme follows system preference or an in-memory manual choice.
   LuCI actions require authenticated POST with native CSRF protection on both schemes.

Native install starts the dashboard daemon, with proxy disabled until login/start.
Account password, auth token, controller secret and nodes are RAM-only. Stopping
proxy preserves the current login; logout clears it. A reboot, daemon restart or
upgrade requires login again. Upgrading preserves network preferences, deletes
legacy account/password/controller-secret UCI fields and legacy URL/XOR options
and the known legacy config.yaml/subscription.yaml/subscription.tmp/cache.db files.
Custom legacy files outside those paths are not automatically deleted. Logical
deletion cannot erase old flash copies, backups or already exported credentials.

## Security and network behavior

- HTTP LuCI access leaves the browser-to-router connection unencrypted. HTTPS
  remains supported. Outbound API, OSS and subscription connections still require
  HTTPS with server chain/hostname verification and configured client identities.
- APXS v2 wire format is byte-for-byte compatible with the Flutter client:
  Ed25519 verification precedes AES-256-GCM authentication/decryption. Reject old
  XOR/plaintext feeds, wrong IDs, modified signatures/tags, oversized data.
- OSS retains its existing signed JSON or Base64/XOR wrapper for compatibility;
  the Ed25519 OSS signature is mandatory. This wrapper is distinct from APXS.
- Every refresh downloads signed OSS with `t=<Unix milliseconds>` and no-cache
  headers. Timestamps advance within the process even in the same millisecond
  or after a clock rollback. This query value is not a cryptographic nonce.
  No OSS configuration is cached on disk. Only the OSS address list (`oss_urls`)
  from a verified, valid OSS file is kept, in `/etc/apex_ua_net_fbcl_bfd4eda921e8/oss-addresses.v1`
  (renamed per brand). The file is mode 0600 and sealed with AES-256-GCM under a
  key derived from the packaged OSS material. It is tried first, before the
  packaged addresses, and every response from it is still verified with the
  packaged Ed25519 key. A missing, invalid or foreign file falls back to the
  packaged addresses. Package removal does not delete it.
- OSS retries follow the Android rule: up to 3 rounds, 1 second apart, first
  the saved list and then the packaged list. Only network errors, timeouts, 5xx
  and 429 are retried. A source that returned another status, an empty or
  unverifiable file or an unusable configuration is skipped for the rest of that
  load. Dashboard branding is automatic and tries one round only.
- `domains` selects API endpoints. `subscribe_domain` independently overrides the
  feed domain, whether path mapping is enabled or not. Mapping off uses defaults;
  mapping on uses configured entries, missing entries keep their default paths.
- Subscription-only mappings may have one empty query parameter such as
  `/v2/feed/download?ticket=&mode=secure`; fill it with the latest token, append
  flag. Plain paths use `?token=...`. Other API query mappings are rejected.
- The subscription mapping key is `/api/v1/client/subscribe?token=`. The legacy
  `/api/v1/client/subscribe` key remains accepted; different values for both keys
  are rejected. Only the right-hand template controls the final token parameter.
- One start/refresh: one getSubscribe, one subscription GET; login is separate.
  No subscription redirect, retry, token reuse, or domain race. If a configured
  feed domain fails, the NEXT user refresh gets a NEW token and uses a backup.
- API, subscription, OSS identities come from their separate Bot bundles. DoH
  uses the existing CA-based independent identity patch, including H1/H2/H3.
  Client builds never contain CA private keys or Ed25519 signing private keys.
  TLS server chain/hostname verification remains mandatory. Server-side mTLS
  enforcement must be configured at the actual TLS termination point.
- No subscription plaintext file, plaintext shell argv, bbolt node cache or provider
  cache writes. Inline proxy providers are supported; external proxy providers
  are rejected to prevent an unverified second node download. Rule providers use
  memory-only caching hooks. Core log events are suppressed; service messages
  contain generic statuses, never URL/token/node credentials. Parsed proxy and
  provider graphs are replaced by an empty config on stop; active connections close.
- Runtime directory is root-only tmpfs. RLIMIT_CORE=0 and PR_SET_DUMPABLE=0 are
  mandatory. Persistent swap or zram with a backing device is rejected; a periodic
  check stops the proxy and session if this condition changes. This is not an
  atomic defense against a privileged administrator enabling swap between checks.
- Controller binds only 127.0.0.1 with a random RAM-only secret. LuCI talks over
  a root-only 0600 Unix socket, carrying login credentials only in memory. Browser
  responses use a whitelist DTO: masked email, traffic, node name/delay/opaque ID;
  never raw core/subscribe JSON, address, UUID, password or full feed URLs. No
  localStorage/sessionStorage or raw core-log endpoint. Arbitrary YAML/file reload
  and config mutation are disabled. Node switching and mode changes do not fetch
  subscriptions. Long operations use one bounded background worker; duplicate
  clicks are rejected and status polling does not repeat downloads.
- Formal packages default to hidden diagnostics and reject the API until a fresh,
  verified signed OSS sets `features.diagnostic_logging_enabled` to boolean true.
  Its 15-minute RAM lease can only be renewed by verified network configuration;
  false, expiry, logout or restart clears data. Local UI cannot extend this lease.
  Build a temporary internal diagnostic package with
  `OPENWRT_DIAGNOSTICS=true` to expose the authenticated LuCI opt-in. Package
  revision is injected from `PKG_RELEASE`, rather than a fixed diagnostic revision.
- Temporary diagnostics are explicitly enabled through the authenticated LuCI
  POST/CSRF bridge. They default off, expire and clear after 15 minutes, and keep
  at most 512 allowlisted structured events in process RAM. Logout and daemon
  shutdown also clear them. The user may download a sanitized text snapshot;
  no log file is created on the router. Endpoint slots, DNS/TCP/TLS error classes,
  HTTP status, elapsed time and public environment facts are recorded, never
  arbitrary error strings, URLs, addresses, bodies, auth headers, node names,
  subscription plaintext or key material. Diagnostic reads use an independent
  handler and do not repeat account/subscription operations or bypass safety checks.
  Display/export uses timestamp, INFO/WARN/ERROR and fixed human-readable messages.
  A core callback maps allowlisted listener/provider log templates to safe enum
  codes before any formatting. Original log arguments are never retained or sent
  to stdout, the core log observable, LuCI, or downloadable files. State reads also
  report bounded node/group counts and deduplicated failures after startup.
- Device headers are only sent on subscription downloads. OpenWrt environment is
  unknown; architecture/model/board/firmware/kernel are evidence, not attestation.
- IPv4 LAN transparent proxy + DNS redirect use fw4/nftables. IPv6 transparent
  proxy and fw3/iptables transparent mode are not implemented. Older firewalls
  can use explicit mixed-port proxy with transparent proxy/DNS hijack disabled.
- Each start checks whether the router has public IPv6 (a global address and a
  TCP handshake to a public resolver). The result sets the core's top-level
  `ipv6`, used only for the router's own connections (node AAAA lookups, IPv6
  nodes, DIRECT dials). `dns.ipv6` stays `false`, so LAN clients never receive
  AAAA and stay on the captured IPv4 path. See `docs/ipv6-auto-detect.md`.
- The subscription's DNS is used as written, including `hosts`. Node names use
  `proxy-server-nameserver` when configured. DNS server host names use the
  subscription's `default-nameserver` by default. Verified OSS can opt in with
  `features.local_dns_bootstrap: true` to also query WAN DNS from
  `/tmp/resolv.conf.d/resolv.conf.auto`. Campus mode is unavailable on the
  router. See `docs/bootstrap-dns.md`.
- Path encryption middleware is not yet supported; Bot rejects it before build.
  Standard OSS mappings ARE supported. No Flutter purchases/profile UI is ported.
- Do not replace the core using a generic download/upload: the site-specific core
  contains mandatory security patches and identities. Online core/rule management,
  IPv6 capture and additional TUN/mixed modes are intentionally absent in this phase.

Plaintext must exist in RAM while the core connects. Owned byte buffers are wiped
after use, but Go/Lua/browser strings, parsed objects and runtime copies cannot be
guaranteed immediately erased. An executable owner/root can extract embedded keys
or runtime data. No claim of protection against root, kernel capture, device-wide
backups, filesystem snapshots or attacker-controlled firmware is made.

Before reporting proxy startup success, the secure loader checks the core's own
locked controller, Mixed TCP/UDP, and (when enabled) TProxy TCP/UDP and DNS TCP/UDP
listener objects. It does not probe ports that could be occupied by another
process. Listener failure stops and clears the partially loaded proxy without
clearing the current login. This check also runs with diagnostics disabled.
DNS listeners bind both protocols synchronously and finish initialization before
readiness is reported. External HTTP rule providers are rejected; inline rules
and public HTTPS rule providers remain supported.

## Validation and build

Panel API requests use HTTP/1.1 with the same JSON UTF-8 and Accept headers as
the desktop/mobile SDK. This is scoped to API compatibility; OSS/subscription
protocol negotiation and all strict TLS/mTLS checks are unchanged. Temporary
diagnostics retain only allowlisted protocol/send/first-byte events and safe
error categories, never original network errors, peer names or request bodies.

Diagnostic schema 3 includes bounded request/attempt identifiers, independent phase
durations, address-family counts, connection reuse, allowlisted TLS metadata,
response-body size and deadline/budget categories. It retains no actual IPs,
DNS names, certificate subjects, raw errors, headers or response bodies.
Token-issuing metadata uses a 75-second total budget, a 30-second TLS handshake
cap and a 60-second response-header cap. The encrypted subscription download
also has a 75-second total budget, including the complete response-body read;
other request purposes retain their 30-second total budget. Earlier caller
cancellation still wins. Partial encrypted bodies are discarded and wiped,
and issued metadata or subscription tokens are never automatically replayed.

Metadata-only timeout health is retained in session RAM for two minutes. A new
manual start chooses randomly among non-cooling API endpoints; if all are cooling,
it attempts only the earliest recovering endpoint without waiting or replaying.
Expiry, removed endpoints, metadata success and logout clear the relevant state.
Caller cancellation, TLS/business rejection and a later download failure do not
penalize metadata health. UI errors retain only fixed stage/category text and
preserve authentication. Diagnostics expose endpoint slot numbers, bounded cooldown
duration and the public package revision, never endpoint names or tokens.

Core parsing and configuration application expose fixed stage names and bounded
durations. Initial geographic database downloads expose only one of GeoIP,
GeoSite, MMDB or ASN, a duration and a safe error category. Raw URLs, paths,
parser errors, rule bodies and proxy credentials never enter diagnostics.
The recorder is limited to 512 events and remains disabled by default with a
15-minute in-memory lifetime. Geographic databases are public rule resources,
not subscription caches; disabling periodic geographic updates does not disable
the first download when a required database is absent. The package now includes
the same public geoip.metadb, GeoSite.dat and ASN.mmdb assets as desktop/mobile.
Startup verifies pinned asset sizes and SHA-256 hashes, then creates only fixed
public-resource symlinks in the protected tmpfs runtime directory. Missing or
changed installed assets fail closed. Subscription data and node credentials
remain in memory. GeoIP.dat is not bundled; an explicitly selected DAT mode
retains the existing core behavior. Routing rules, geodata-mode, data URLs and
TLS verification are unchanged.

Run `go test -C openwrt/runtime ./...`, Python unittest openwrt/tests, shell syntax
checks, and full Linux core builds for all three families. TLS tests must verify
correct identity acceptance, cross-purpose rejection and untrusted server failure.
Official SDK packaging runs on Linux CI; package-manager installation, fw4 rules,
  DNS hijack and routing throughput must be tested on actual routers before declaring
a hardware model verified. Windows alone cannot execute OpenWrt SDK tooling.

For explicit proxy-only installation on an older firewall, run
`APEX_MIXED_ONLY=1 sh install.sh`. This disables transparent proxy and DNS hijack;
it does not add fw3/iptables transparent forwarding support.

Build inputs use existing SUBSCRIPTION_*, CONFIG_PUBKEY_ED25519, OSS_URL_1..10,
XOR_KEY (OSS only), MTLS_* environment values. The host-side generator receives
identity JSON on stdin and AES-GCM packs it into temporary Go source with split
key shares; private PEM and subscription AES keys are not literal source/binary
strings. This reduces accidental plaintext exposure, not root-proof key storage.
Temporary source is deleted on exit. Distributed binaries contain extractable
client keys, just like desktop/mobile builds. Never publish generated source or vaults.

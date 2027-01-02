# Sourced by firewall4 (ACTION=includes) to restore online PPPoE sessions
# into named set pppoe_sessions after fw4 reload clears it.
if [ -d /var/run/pppoe-online ]; then
	for _oif in /var/run/pppoe-online/*; do
		[ -f "$_oif" ] || continue
		nft add element inet fw4 pppoe_sessions { "$(basename "$_oif")" } 2>/dev/null
	done
fi
:

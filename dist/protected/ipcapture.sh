#!/bin/bash
#
# This script is saved here for archive only. Is not used on this website.
#   Its use is on AIS Station servers to check in and report ip address on local LAN 
#   so admin knows where to ssh to from Windows machine via Splashtop. 
#
# Get IP address with "ifconfig" (replace with "ip addr show" if needed)
ip_output=$(ifconfig | grep -Eo 'inet ([0-9.]+).*')

# Check if output is empty (no IP found)
if [[ -z "$ip_output" ]]; then
  echo "Error: Could not determine local IP address."
  exit 1
fi

# Extract IP address only
read -r -a local_ip <<< $ip_output

# Define the target URL with parameter name (replace with your details)
target_url="https://dashboard.riverboattracker.com/cgi/?site=PortByron&ip=${local_ip[1]}"

# Send the request with curl
curl -s "$target_url"

# Success message (optional)
#echo "Local IP address sent to $target_url"
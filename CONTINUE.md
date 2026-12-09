# Offtrack Studio continuation

1. Push the current branch once a writable GitHub repository is available. The currently connected integration denied repository creation.
2. Import the GitHub repository into Render with the provided Blueprint. Configure the Supabase publishable settings and MusicBrainz contact, then verify the public health and catalog endpoints.
3. Set the Render origin and exact account callback in Supabase. Configure email delivery and verify sign-up confirmation, sign-in, reset, and sign-out end to end with an authorized test account.
4. Check installation, MP3 saving, native share, and Spotify Local Files on a physical iPhone and Android device.
5. Validate optional creator-enabled SoundCloud downloads with approved app credentials and an authorized test track.

The launch package now includes a Windows x64 CMD installer and Android has an in-app install action. Run the Windows install and Start-menu launch on a physical Windows PC and Android install on a physical Android phone. The production Node server and loopback URL have been smoke-tested on Linux. Hosted Render remains blocked by the missing writable repository.

For the public PowerShell one-command installer, place the Windows ZIP on the production service, set `WINDOWS_INSTALLER_PATH` and `WINDOWS_INSTALLER_PUBLIC=true`, and verify that an unauthenticated Windows client can download and install it. The authenticated preview uses a browser download followed by a verified PowerShell install command.

Next metadata checks need user-provided free YouTube Data API and AcoustID application keys. Verify Windows DPAPI key persistence, the assembled application with official Windows fpcalc, and Start-menu, desktop and taskbar icon behavior on a Windows PC. The Linux Chromaprint binary and the public catalog and artwork responses were verified separately.

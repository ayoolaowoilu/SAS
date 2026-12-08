# SAS User Guide

This guide covers creating an attendance sheet, sharing it, and checking in. You can use link or QR check-in without giving the app access to device location.

## For organizers

### 1. Sign in

Select **Get Started** or **Sign in** and create an account with your name, email, and password, or continue with Google if Google sign-in is enabled.

### 2. Create a group or event

From your attendance workspace, choose **Add a group or event**. Enter a name, such as a class, club, meeting, or workshop. A reference code is optional. Groups keep related sheets and check-ins together.

### 3. Create an attendance sheet

Open the group and select **Add attendance sheet**. Give the sheet a title and choose how long it should stay open (from 5 minutes to 12 hours).

Select the check-in methods attendees may use:

| Method | What attendees do | Uses device location? |
| --- | --- | --- |
| **Share link** | Open the shared attendance page and submit the form. | No |
| **Live QR code** | Scan the organizer’s rotating code with a phone camera. | No |
| **Approximate area** | Choose this option to include an estimated area based on the attendee’s internet connection. | No |
| **GPS proximity** | Allow device location and check whether the attendee is within the sheet’s radius. | Yes |

Link and QR are selected by default. To offer check-in without any location collection, leave **Approximate area** and **GPS proximity** turned off. At least one check-in method must remain enabled.

GPS is optional. If you enable it, choose a radius (10–10,000 metres; the default is 30 metres) and capture the activity location on the device you are using. The activity location is saved for the sheet so attendee distance can be checked against it. A mobile phone with Precise Location enabled is recommended; computers may not have GPS and can report a rough position. Indoor location readings can also be inaccurate. Attendees can still choose another enabled method instead.

Choose the attendee registration fields you need. Sheets start with name, email, and registration number; you can mark fields optional, remove them, or add custom fields, up to 15 total. Each browser can check in once per sheet; if email is collected, the same email also cannot check in twice.

Select **Create attendance sheet** when setup is complete.

### 4. Share the sheet

On the attendance summary:

- Select **Share link** to share or copy the direct check-in link.
- Select **Copy code** to copy the six-character code. Attendees can enter it from **Check In** on the home page.
- If QR is enabled, display the live QR code for attendees to scan. It refreshes every 10 seconds; attendees should submit soon after scanning.

### 5. Follow and export check-ins

The attendance summary refreshes every five seconds. It shows the check-in method and, when selected and available, the approximate area. GPS check-ins also show the calculated distance. Select **Download CSV** to save a report. Select **Close attendance** to stop further check-ins before the timer ends.

## For attendees

No account is needed to check in. The six-character code is not case-sensitive.

Each browser can check in once per sheet. Shared devices share this limit. It helps prevent repeat submissions but is not identity verification: clearing browser data or switching browsers can bypass it.

1. Open the link from the organizer, or select **Check In** on the home page and enter the code.
2. Fill in the requested registration fields.
3. Choose one of the methods the organizer enabled:
   - **Share link** does not request device location.
   - **Live QR code** is selected automatically when you scan the organizer’s displayed code.
   - **Approximate area** does not request GPS permission. It is an estimate, may be unavailable or inaccurate, and is only saved when you choose it.
   - **GPS proximity** asks for location permission and checks your reported position against the organizer’s saved location and radius. A mobile phone with Precise Location enabled usually works best. Computers and indoor readings can be inaccurate. You can choose a non-location method instead if one is enabled.
4. Select **Check in** and wait for confirmation.

If a QR code has expired, wait for it to refresh and scan the new code. Location coordinates from an attendee’s GPS check-in are used to calculate distance and are not saved.

## Common questions

**Do I have to share my location?**  
No. The organizer can enable link and/or QR check-in without location. Approximate area and GPS are separate optional methods.

**Why is my approximate area missing or wrong?**  
It is a rough estimate from the internet connection, not a precise phone location. It may be unavailable or inaccurate, for example when using a VPN or mobile network.

**Why is GPS inaccurate on my computer or indoors?**  
Many computers do not have GPS and may rely on Wi-Fi or other rough signals. Buildings can also weaken location signals. Try a mobile phone outdoors with Precise Location enabled, or use another enabled check-in method.

**Why can’t I check in again with the same email?**  
Each browser can check in once per sheet. If email is collected, each email address can also be used once for that sheet. The browser limit is best-effort and can be reset by clearing browser data or switching browsers.

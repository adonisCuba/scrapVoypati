# Expo Price Monitor App

Expo React Native application that monitors product prices from an API endpoint.

## Project Status

- [x] Verify that the copilot-instructions.md file in the .github directory is created.
- [x] Clarify Project Requirements
- [x] Scaffold the Project
- [x] Customize the Project
- [x] Install Required Extensions
- [x] Compile the Project
- [x] Create and Run Task
- [x] Launch the Project
- [x] Ensure Documentation is Complete

## Project Requirements

- Expo React Native app
- Fetch data from API every 5 minutes
- Check product prices
- Alert when any product has price = 1
- API endpoint: https://voypati.com/api/proxy?target=products&page=8&page_size=24&isPresale=false

## Implemented Features

- ✅ Automatic price checking every 5 minutes
- ✅ Background task execution (works when app is minimized)
- ✅ Foreground service mode (Android) - precise 5-minute intervals
- ✅ Local notifications for products with price = 1
- ✅ Visual product list with special price highlighting
- ✅ Manual refresh capability (pull-to-refresh)
- ✅ Error handling and status display
- ✅ Cross-platform support (iOS, Android, Web)

## Technical Implementation

- Uses `expo-background-fetch` and `expo-task-manager` for background execution
- TaskManager.defineTask for background price checking
- Minimum interval: 5 minutes (OS may adjust to 15+ minutes in background)
- Notifications triggered from background task when price = 1 detected
- **Foreground service (Android)**: Uses `expo-keep-awake` for precise 5-min checks
- Persistent notification shown when foreground service is active
- Toggle switch in UI to enable/disable foreground mode

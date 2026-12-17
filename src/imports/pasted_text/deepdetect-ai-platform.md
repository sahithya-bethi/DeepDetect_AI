Create a premium AI SaaS web application called **DeepDetect AI**.

The application should be an enterprise-grade AI-powered anomaly detection platform for uploaded datasets and uploaded images. It must have a modern UI similar to Linear, Framer, Stripe Dashboard, Notion, and OpenAI.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎨 DESIGN SYSTEM
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Theme:
• Light Mode Only

Background:
#F8F2EC (Soft Cream)

Primary Color:
#FF7A45

Cards:
White
Soft Shadows
Glassmorphism
20px Border Radius

Typography:
Poppins

Style:
Premium SaaS
Minimal
Modern
Enterprise AI Platform
Investor Ready

Animations:
• Framer Motion
• Fade In
• Slide Up
• Floating Cards
• Hover Lift
• Counter Animation
• Smooth Page Transitions
• Soft Gradient Glow

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚙️ TECH STACK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

React
TypeScript
Tailwind CSS
Vite
Supabase
React Router
Framer Motion
Recharts
Lucide React

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚫 DO NOT INCLUDE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

❌ Login

❌ Signup

❌ Authentication

❌ Live Transactions

❌ Fake Banking Data

❌ Random Fraud Feed

❌ Fake Real-Time Monitoring

❌ Fake AI Results

❌ Fake Bounding Boxes

❌ Random Highlighted Regions

❌ Fake Heatmaps

Do not pretend that the AI knows the exact location of an anomaly if the model is only performing image classification.

The application must remain honest and technically accurate.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🧭 NAVIGATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Sticky Blur Navbar

DeepDetect AI Logo

Menu

• Home

• Dashboard

• Upload Dataset

• Upload Image

• Anomaly Dashboard

• History

• Reports

• AI Insights

Right Button

Get Started

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🏠 HOME
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Premium Hero Section

Badge

✨ AI-Powered Anomaly Detection Platform

Heading

Uncover insights with brilliant clarity

Highlight only "brilliant"

Description

Upload datasets and images.

Detect anomalies using Explainable Artificial Intelligence.

Buttons

Upload Dataset

Upload Image

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 DASHBOARD
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Display only analytics generated from uploaded files.

Cards

Uploaded Datasets

Uploaded Images

Completed Analyses

Detected Anomalies

Average Confidence

Average Risk Score

Charts

Line Chart

Daily Uploads

Line Chart

Daily Anomalies

Pie Chart

Detection Results

Safe

Warning

High Risk

Bar Chart

Uploaded File Types

CSV

Excel

JSON

Images

Bar Chart

Risk Distribution

Low

Medium

High

Everything should update automatically after each upload.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📂 UPLOAD DATASET
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Modern Drag & Drop

Supported

CSV

Excel

JSON

After Upload

Show

Dataset Name

Rows

Columns

Upload Date

Upload Time

File Size

Calendar Date

Buttons

Run AI Analysis

Download Report

Delete Dataset

Analysis Summary

Missing Values

Duplicate Rows

Column Detection

Anomaly Count

Confidence Score

Risk Level

AI Explanation

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🖼️ UPLOAD IMAGE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Modern Drag & Drop

Large Preview

Supported

PNG

JPG

JPEG

WEBP

Buttons

Analyze Image

Reset

Download Report

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚨 IMPORTANT IMAGE ANALYSIS REQUIREMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The uploaded image must NEVER display fake bounding boxes.

The uploaded image must NEVER display fake highlighted areas.

The uploaded image must NEVER display fake segmentation masks.

The uploaded image must NEVER display random rectangles.

The uploaded image must remain exactly as uploaded.

If the AI model is only performing image classification, it should NEVER pretend to know the exact location of the anomaly.

Instead, display a professional AI Analysis Report beside or below the image.

The AI Analysis Report should include:

━━━━━━━━━━

Detection Result

Examples

Normal

Anomaly Detected

Suspicious

Unable to Determine

━━━━━━━━━━

Confidence Score

Example

96.7%

━━━━━━━━━━

Risk Level

Low

Medium

High

━━━━━━━━━━

Detected Issues

Examples

Possible crack detected

Surface defect detected

Abnormal texture detected

Deepfake characteristics detected

Document manipulation suspected

Medical image abnormality detected

Image quality too low

Blurred image

Missing object

No anomaly detected

━━━━━━━━━━

AI Explanation

Explain in simple language why the image was classified.

Example

"The uploaded image contains abnormal visual patterns and structural inconsistencies compared with the learned normal image distribution. Based on these features, the AI predicts a high probability of anomaly."

━━━━━━━━━━

Recommendation

Examples

Manual inspection recommended.

Capture a higher-resolution image.

Retake image under better lighting.

Re-upload the image.

No further action required.

━━━━━━━━━━

Image Metadata

File Name

Resolution

Dimensions

File Size

Upload Date

Upload Time

Scan Date

Scan Time

━━━━━━━━━━

If a true object detection or segmentation model (such as YOLO, Detectron2, SAM, or Grounding DINO) is NOT integrated, NEVER attempt to localize anomalies.

The system must prioritize honest AI explanations over fake visual localization.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚨 ANOMALY DASHBOARD
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Display only detected anomalies.

Cards

Today's Analyses

Today's Anomalies

High Risk

Medium Risk

Low Risk

Charts

Anomalies Over Time

Risk Distribution

Dataset vs Image Analysis

Confidence Trend

Latest Detection Table

Columns

File Name

Type

Confidence

Risk

Upload Date

Upload Time

Status

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📜 HISTORY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Timeline UI

Each uploaded file/image becomes one history card.

Card

Thumbnail

File Name

File Type

Upload Date

Upload Time

Scan Date

Scan Time

Confidence

Risk

Result

Buttons

Open Report

Download PDF

Delete

Filters

Search

Calendar

Date Range

File Type

Risk Level

Newest

Oldest

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📄 REPORTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Generate one report for every uploaded file.

Include

Summary

Confidence

Risk

AI Explanation

Detected Issues

Charts

Upload Information

Scan Information

Download PDF

Download CSV

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🧠 AI INSIGHTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Explainable AI Dashboard

Confidence Meter

Risk Meter

Pattern Analysis

Feature Importance

AI Recommendations

Future Improvements

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📅 DATE & TIME
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Automatically record

Upload Date

Upload Time

Scan Date

Scan Time

Display these on every page.

Use Calendar Date Picker for filters.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📁 SAMPLE DATA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Create realistic datasets and sample images.

Every chart, graph, dashboard statistic, history record, report, and AI insight must be generated dynamically from uploaded datasets and uploaded images.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 FINAL GOAL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Build a production-quality AI SaaS application that is visually stunning, technically accurate, and suitable for an academic project, GitHub portfolio, and investor demo.

The platform should **never fake AI capabilities**. If the model is a classifier, it should classify and explain results instead of drawing incorrect highlighted regions. If precise localization is required in the future, it should only be enabled after integrating a real object detection or segmentation model such as YOLO or SAM.
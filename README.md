# AllArena – Multi-Sport Arena Booking Platform

**One Platform. Every Sport. Every Arena.**

AllArena is a full-stack, mobile-first sports arena booking and management platform that simplifies the discovery, reservation, and management of sports facilities.

From football turfs and cricket grounds to badminton courts and other sports facilities, AllArena provides a unified platform where customers can discover arenas, check availability, and book their preferred time slots online.

The platform also provides dedicated dashboards for arena owners and administrators to manage facilities, bookings, and platform operations.

## Overview

Booking sports facilities often involves manual communication, uncertain availability, and fragmented management. AllArena aims to solve these challenges by bringing customers, arena owners, and administrators together through a centralized digital platform.

The project follows a monorepo architecture consisting of three independent applications:

- **Customer Web App:** Discover sports arenas, explore facilities, check availability, and make online bookings.
- **Owner Dashboard:** Register and manage arenas, update availability, and handle customer bookings.
- **Admin Dashboard:** Manage platform users, arena owners, listings, and overall platform operations.

## Key Features

### Customer Application
- Browse and discover sports arenas.
- Explore facilities across different sports.
- View arena details, photos, amenities, and operating hours.
- Check date-based booking availability.
- View available and already-booked time slots.
- Book arenas through an online reservation workflow.
- Secure customer authentication and session management.
- Access booking history and reservation details.
- Email notifications for OTP verification and booking confirmations.

### Arena Owner Dashboard
- Dedicated owner authentication.
- Register and set up sports arenas.
- Create and manage arena listings.
- Update arena details, images, amenities, and operating hours.
- Manage incoming customer bookings.
- View bookings associated with owned arenas.
- Owner-specific data access and management.

### Admin Dashboard
- Dedicated administrator authentication.
- Centralized platform management.
- Manage customer and arena owner accounts.
- Oversee arena listings and platform operations.
- Role-based access to administrative functionality.

### Booking & Payment
- Date-based arena availability.
- Time-slot-based reservation system.
- Booking conflict prevention through availability checks.
- Integrated online payment workflow using Razorpay.
- Booking records maintained in the database.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React.js, TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes, Node.js |
| Database | TiDB Cloud (MySQL compatible) |
| ORM | Prisma ORM |
| Authentication | Auth.js / Custom Authentication |
| Payments | Razorpay |
| Email Services | Nodemailer, Gmail SMTP |
| Image Management | ImageKit |
| Package Management | npm Workspaces |
| Version Control | Git, GitHub |

## Project Architecture

AllArena follows a monorepo architecture, maintaining multiple applications and shared database resources in a single repository.

```text
AllArena/
│
├── apps/
│   ├── web/                 # Customer-facing application
│   ├── owner/               # Arena owner dashboard
│   └── admin/               # Administrator dashboard
│
├── packages/
│   └── db/                  # Shared Prisma database package
│       └── prisma/
│           └── schema.prisma
│
├── .env
├── package.json
└── README.md
```

### Architecture Highlights

- **Monorepo Architecture:** Multiple applications maintained within one repository.
- **Shared Database:** Customer, owner, and admin applications interact with a common database.
- **Centralized Schema:** Prisma ORM manages database models and relationships.
- **Role-Based Access Control:** Separate authentication and access permissions for different user roles.
- **Independent Applications:** Customer, owner, and admin applications can be developed and deployed independently.

## Getting Started

### Prerequisites

- Node.js
- npm
- Git
- Access to a MySQL-compatible database (TiDB Cloud or MySQL)
- Required third-party service credentials

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/AllArena.git

cd AllArena
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create the required `.env` files based on each application's configuration.

Example environment variables:

```env
# Database
DATABASE_URL="your_database_connection_string"

# Authentication
AUTH_SECRET="your_auth_secret"

# Email Configuration
EMAIL_USER="your_email"
EMAIL_PASS="your_email_app_password"

# Payment Gateway
RAZORPAY_KEY_ID="your_razorpay_key"
RAZORPAY_KEY_SECRET="your_razorpay_secret"

# Image Management
IMAGEKIT_PUBLIC_KEY="your_public_key"
IMAGEKIT_PRIVATE_KEY="your_private_key"
IMAGEKIT_URL_ENDPOINT="your_imagekit_endpoint"
```

Variable names and locations may differ depending on the application configuration.

**Important:** Never commit environment files, API keys, database credentials, or other sensitive information to GitHub.

### 4. Set Up the Database

Configure your database connection and synchronize the Prisma schema.

```bash
npx prisma db push --schema=packages/db/prisma/schema.prisma
```

Generate Prisma Client if required:

```bash
npx prisma generate --schema=packages/db/prisma/schema.prisma
```

### 5. Run the Applications

Start the customer application:

```bash
npm run dev --workspace=apps/web
```

Start the arena owner dashboard:

```bash
npm run dev --workspace=apps/owner
```

Start the admin dashboard:

```bash
npm run dev --workspace=apps/admin
```

Each application runs independently on its configured development port.

## Database

AllArena uses TiDB Cloud, a MySQL-compatible distributed SQL database, with Prisma ORM for database access.

The shared database manages:

- Customer accounts and authentication.
- Arena owners and their profiles.
- Sports arenas and facility details.
- Booking records and time-slot availability.
- Payment-related information.

All applications use shared database infrastructure while maintaining application-specific access controls.

## Security

- Role-based authentication and authorization.
- Protected dashboard routes.
- Owner-specific access to arena and booking data.
- Server-side handling of sensitive operations.
- Environment-based configuration for credentials.
- Database-backed user and booking management.

## Project Status

**Under Development**

The core application architecture, database integration, authentication workflows, booking functionality, dashboards, and payment integration have been implemented.

Testing, deployment preparation, and production validation are ongoing.

## Future Improvements

- Comprehensive automated testing.
- Production deployment and infrastructure optimization.
- Booking analytics and reporting.
- Enhanced notification and communication workflows.
- Database connection pooling and performance optimization.
- Additional administrative monitoring and management features.

## Contributing

Contributions, suggestions, and feedback are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Commit your changes.
4. Push your branch.
5. Open a Pull Request.

## License

All rights reserved. This project is not currently distributed under an open-source license.

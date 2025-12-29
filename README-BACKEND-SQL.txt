Infotech Digital — V2 (Light) + SQL backend + Custom Booking UI

Deploy on Azure Static Web Apps
- app_location: /
- api_location: api
- output_location: (blank)

App setting required:
SQL_CONNECTION_STRING = Server=tcp:YOURSERVER.database.windows.net,1433;Database=YOURDB;User ID=YOURUSER;Password=YOURPASSWORD;Encrypt=true;TrustServerCertificate=false;Connection Timeout=30;

Create tables in Azure SQL:

1) Leads (Contact form)
CREATE TABLE dbo.Leads (
  Id INT IDENTITY(1,1) PRIMARY KEY,
  FullName NVARCHAR(120) NOT NULL,
  Email NVARCHAR(320) NOT NULL,
  CompanyWebsite NVARCHAR(500) NULL,
  HelpTopic NVARCHAR(80) NULL,
  Message NVARCHAR(MAX) NOT NULL,
  SourcePage NVARCHAR(200) NULL,
  CreatedAtUtc DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_Leads_CreatedAtUtc ON dbo.Leads (CreatedAtUtc DESC);

2) Bookings (Discovery Call booking UI)
CREATE TABLE dbo.Bookings (
  Id INT IDENTITY(1,1) PRIMARY KEY,
  FullName NVARCHAR(120) NOT NULL,
  Email NVARCHAR(320) NOT NULL,
  BookingDate NVARCHAR(10) NOT NULL,   -- YYYY-MM-DD
  BookingTime NVARCHAR(10) NOT NULL,   -- HH:MM
  Medium NVARCHAR(40) NOT NULL,        -- Zoom/Teams/Google Meet/Phone Call
  Goal NVARCHAR(MAX) NOT NULL,
  SourcePage NVARCHAR(200) NULL,
  CreatedAtUtc DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_Bookings_CreatedAtUtc ON dbo.Bookings (CreatedAtUtc DESC);

Endpoints:
- GET  /api/health
- POST /api/lead
- POST /api/booking

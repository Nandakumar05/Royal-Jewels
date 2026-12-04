# Royal Jewels – E-Commerce Jewellery Store

## 1. Project Overview

Royal Jewels is a full-stack e-commerce web application designed for purchasing gold, silver and diamond jewellery online. The platform provides a responsive shopping experience with product browsing, customer authentication, cart management, secure checkout, online test payments and order tracking.

The application also includes an admin dashboard for managing products, inventory, customers, orders and sales reports.

## 2. Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- HTML5
- CSS3
- Recharts
- Fetch API

### Backend
- Java 21
- Spring Boot
- Spring Security
- Spring Data JPA
- Hibernate
- REST APIs
- Maven

### Database
- MySQL
- MySQL Workbench

### Payment Gateway
- PayPal Sandbox
- Cash on Delivery (COD)

### Development Tools
- Visual Studio Code
- Git and GitHub
- Postman / cURL

## 3. Customer Features

- Premium jewellery homepage
- Gold, Silver and Diamond collections
- Product listing and detailed product views
- Multiple product images
- Product search, filtering and sorting
- Shopping cart
- Wishlist
- Customer registration and login
- Quantity selection and stock validation
- Checkout and delivery address management
- Cash on Delivery
- PayPal Sandbox payment
- Order confirmation
- Order history
- Order status tracking
- Responsive user interface

## 4. Admin Features

- Role-based administrator authentication
- Admin dashboard
- Add, edit and delete products
- Product category management through product assignment
- Multiple product image uploads
- Inventory management
- Customer management
- Order management
- Order status updates
- Sales reports and analytics
- Category-wise sales reports
- Daily and monthly sales reports
- Top-selling products
- Payment status monitoring

## 5. System Architecture

The application follows a three-tier architecture:

React Frontend → Spring Boot REST API → MySQL Database

The Spring Boot backend handles business logic, authentication, database operations and communication with the PayPal Sandbox payment gateway.

## 6. Database Tables

| Table | Purpose |
|---|---|
| users | Customer and administrator accounts |
| products | Product details and inventory |
| orders | Customer orders |
| order_items | Individual products within orders |
| payments | PayPal payment transactions |

Additional product image storage is handled by the image management implementation.

## 7. Installation and Setup

### Prerequisites

- Java JDK 21
- Node.js compatible with the installed Vite version
- npm
- MySQL Server
- Visual Studio Code
- Git
- PayPal Developer account for sandbox payments

### Database Setup

Create the database in MySQL Workbench:

```sql
CREATE DATABASE IF NOT EXISTS jewellery_store;
USE jewellery_store;
```

Configure a local MySQL user with access to the database.

### Backend Configuration

Open:

`backend/src/main/resources/application.properties`

Configure the database connection using your local MySQL credentials.

Do not commit real passwords or payment gateway secrets to GitHub.

Set the following environment variables for PayPal integration:

- PAYPAL_CLIENT_ID
- PAYPAL_CLIENT_SECRET

The backend uses the PayPal Sandbox environment for test transactions.

### Run the Backend

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Backend URL:

http://localhost:8080

### Run the Frontend

Open a separate terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend URL:

http://localhost:5173

## 8. REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Customer registration |
| POST | /api/auth/login | User authentication |
| GET | /api/products | Retrieve products |
| GET | /api/products/{id} | Retrieve product details |
| POST | /api/products | Add product |
| PUT | /api/products/{id} | Update product |
| DELETE | /api/products/{id} | Delete product |
| POST | /api/products/images | Upload product image |
| POST | /api/orders | Place COD order |
| GET | /api/orders/my-orders | Customer order history |
| GET | /api/orders/{id} | Retrieve customer order |
| GET | /api/admin/orders | Retrieve all orders |
| PUT | /api/admin/orders/{id}/status | Update order status |
| GET | /api/admin/customers | Retrieve customers |
| GET | /api/admin/reports/summary | Sales report summary |
| POST | /api/payments/create | Create PayPal payment |
| POST | /api/payments/{id}/capture | Capture PayPal payment |

Administrative operations require administrator authentication.

## 9. Payment Integration

The application supports Cash on Delivery and PayPal Sandbox payments.

PayPal payment workflow:

1. Customer selects online payment.
2. Backend creates a PayPal payment order.
3. Customer approves the payment using a sandbox account.
4. Backend captures and verifies the payment.
5. Customer order is recorded in the database.
6. Payment status is updated to PAID.
7. Inventory is updated.
8. Customer can view the order in order history.

PayPal Sandbox uses virtual money. No real financial transactions are performed.

The application uses a fixed demonstration exchange rate for INR-to-USD conversion.

## 10. Order Management

The supported order lifecycle is:

PLACED → CONFIRMED → PROCESSING → SHIPPED → OUT_FOR_DELIVERY → DELIVERED

Eligible orders can also be cancelled according to the implemented cancellation rules.

## 11. Security Features

- BCrypt password hashing
- Spring Security authentication
- Role-based access control
- Protected administrator endpoints
- Customer-specific order access
- Server-side payment verification
- Stock validation
- Input validation
- Environment-based PayPal credential configuration

## 12. Production Build

### Frontend

```powershell
cd frontend
npm run build
```

Build output: `frontend/dist`

### Backend

```powershell
cd backend
.\mvnw.cmd clean package -DskipTests
```

Build output: `backend/target/back-end-0.0.1-SNAPSHOT.jar`

## 13. Testing

The application has undergone manual functional testing covering:

- Customer authentication
- Administrator authentication
- Product CRUD operations
- Product image uploads
- Cart and wishlist
- COD checkout
- PayPal Sandbox payment capture
- Order history
- Order status updates
- Inventory updates
- Customer management
- Sales reports
- Frontend production build
- Backend production build

Automated test coverage has not been fully verified.

## 14. Current Limitations and Future Enhancements

- Public cloud deployment
- Production-ready payment configuration
- Live currency conversion
- Automated payment reconciliation and refunds
- Email and SMS order notifications
- Product reviews and ratings
- Cloud-based image storage
- Expanded automated testing
- Production security hardening

## 15. Developer

**Nandakumar S. V.**

Bachelor of Engineering – Computer Science and Engineering

Java Full Stack Developer

## 16. Conclusion

Royal Jewels demonstrates the development of a full-stack e-commerce platform using React, Spring Boot and MySQL. It integrates customer shopping features, administrator operations, inventory management, order processing, sandbox payments and sales analytics into a single application.

Developed as a Full Stack Developer assignment.
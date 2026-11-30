# Hospital Management Microservices

An enterprise-grade hospital management system built with **Java and Spring Boot 4**, following **Clean Architecture** ideas. It is a learning project: 60 business use cases are implemented, but only the patient use cases are exposed over HTTP and persisted (see the module table below).

## 🏗️ Architecture

The project follows the **Clean Architecture** (Onion Architecture) pattern to ensure that the core business logic is independent of frameworks, UI, and databases.

### Layer Separation
- **Domain Layer** (`core/domain`): business entities and repository interfaces (ports). No Spring or JPA dependencies; the only library used is Lombok (`@Data`, `@Builder`, ...) for boilerplate.
- **Application Layer** (`core/usecase`): use cases that orchestrate the business flow. Each module keeps its use cases in a single class (`PatientUseCase`, `ClinicalUseCase`, `BillingUseCase`, `SchedulingUseCase`), so those classes hold many responsibilities each.
- **Infrastructure Layer** (`infrastructure`): framework-specific implementations (Spring Data JPA, REST controllers, configuration). Only `patient-service` has this layer.

Repository ports expose targeted queries (for example `findByArchived`, `searchByName`, `findByPatientIdAndStatus`) so the use cases never load whole tables and filter in memory.

### Microservices Ecosystem
| Service | Responsibility | Port |
|:---|:---|:---|
| **Discovery Server** | Service registration and discovery via Netflix Eureka. | `8761` |
| **API Gateway** | Central entry point with routing and load balancing. | `8080` |
| **Patient Service** | Manages patient profiles, insurance, and emergency data. | `8081` |
| **Clinical Service** | Doctors, departments and medical records. Domain-only library: entities, repository ports, use case. | none |
| **Scheduling Service** | Appointments and availability logic. Domain-only library. | none |
| **Billing Service** | Invoicing, payments and discounts. Domain-only library. | none |

Clinical, Scheduling and Billing are plain Java libraries, not runnable services: they have no controllers, no persistence adapters, no Spring application class and no port, they do not register with Eureka, and the gateway (`api-gateway/src/main/resources/application.yml`) routes only `/api/v1/patients/**` to `patient-service`. Their use cases are tested against in-memory fake repositories.

---

## 🚀 Getting Started

### Prerequisites
- **Java 17** (Environment Default)
- **Maven 3.9+** (optional: use the bundled `./mvnw` wrapper instead)
- **PostgreSQL** on port 5432, or Docker to run the one in `docker-compose.yml`

### Configuration and security
Nothing is open by default and no credentials are committed. The services read
their secrets from environment variables (names listed in `.env.example`, no values):

| Variable | Used by | Purpose |
|:---|:---|:---|
| `DB_USER`, `DB_PASSWORD` (`DB_URL` optional) | patient-service | PostgreSQL access |
| `HOSPITAL_API_USER`, `HOSPITAL_API_PASSWORD` | api-gateway, patient-service | HTTP Basic credentials for the API (role `STAFF`) |
| `EUREKA_USER`, `EUREKA_PASSWORD` (`EUREKA_HOST` optional) | discovery-server, gateway, patient-service | HTTP Basic credentials for the registry |

A service started without its required variables fails at startup. Generate long random values for anything beyond your laptop.

- **Authentication**: every API endpoint requires HTTP Basic credentials, at the gateway and again at patient-service (the gateway forwards the `Authorization` header). Anonymous requests get `401`. Only `/actuator/health` is public. This is a deliberately small design for a learning project; for real use, replace it with an OAuth2/JWT resource server behind TLS (Basic credentials are only safe over HTTPS).
- **Gateway**: the discovery locator is disabled, so only the routes declared in `api-gateway/src/main/resources/application.yml` are reachable.
- **Actuator**: only `health`, `info` and `prometheus` are exposed; everything except `health` needs credentials, and health details are shown only to authenticated users.
- **Eureka**: the dashboard and `/eureka/**` require credentials.
- **Database schema**: managed by Flyway (`patient-service/src/main/resources/db/migration`); Hibernate only validates it. Databases created earlier by `ddl-auto=update` are adopted by the idempotent `V1` migration.
- **Local development**: run each service with `SPRING_PROFILES_ACTIVE=dev`. That profile supplies fake, well-known credentials (`dev` / `dev-password`, DB `user` / `password`), lets Hibernate update the schema and logs SQL. Never use it on a reachable host.

### Database setup
Quickest path: `docker compose up -d` starts PostgreSQL 16 with the `hospital_patient_db` database and the `dev` profile's credentials (`user` / `password`; override with `DB_USER` / `DB_PASSWORD`), bound to localhost only. Then run the services with `SPRING_PROFILES_ACTIVE=dev`. Use `./mvnw` anywhere this README says `mvn`.

To use your own PostgreSQL instead:

`patient-service` needs an existing PostgreSQL database; Flyway creates the tables but not the database itself. With the default `DB_URL`:
```bash
createdb hospital_patient_db     # or: psql -c 'CREATE DATABASE hospital_patient_db;'
export DB_USER=... DB_PASSWORD=...   # a role that can create tables in it
```
Using `DB_URL`, point the service at a different database or host. Unit and slice tests use in-memory H2 and need no PostgreSQL.

### Running the System
1. **Start Discovery Server**:
   ```bash
   cd discovery-server && mvn spring-boot:run
   ```
2. **Start API Gateway**:
   ```bash
   cd api-gateway && mvn spring-boot:run
   ```
3. **Start Business Services**:
   ```bash
   cd patient-service && mvn spring-boot:run
   ```

---

## 📖 API Documentation

Each business microservice is integrated with **SpringDoc OpenAPI (Swagger)**.

- **Swagger UI**: `http://localhost:[service-port]/swagger-ui.html`
- **OpenAPI JSON**: `http://localhost:[service-port]/v3/api-docs`

### Key Endpoints (Gateway)
All calls need HTTP Basic credentials, e.g. `curl -u "$HOSPITAL_API_USER:$HOSPITAL_API_PASSWORD" ...`.
- **Register Patient**: `POST http://localhost:8080/api/v1/patients`
- **Get Patient**: `GET http://localhost:8080/api/v1/patients/{id}`
- **List active patients**: `GET http://localhost:8080/api/v1/patients?page=0&size=20` (zero-based `page`, default 0; `size` 1-100, default 20; oldest first)

---

## 🛠️ Tech Stack & Patterns
- **Spring Boot 4.2**: Core framework (Java 17).
- **Spring Cloud 2026.0**: Microservices orchestration (Eureka, Gateway).
- **Spring Data JPA**: Database abstraction.
- **MapStruct**: High-performance object mapping.
- **Lombok**: Boilerplate reduction.
- **Dependency inversion**: use cases depend on repository interfaces; JPA adapters implement them.
- **Clean Architecture**: layered packages (domain, use case, infrastructure). Use cases are grouped per module in one class rather than one class per use case.

---

## 🧪 Testing & Quality
- **Unit Tests**: Use cases tested in isolation with JUnit 5 (Mockito in `patient-service`, in-memory fake repositories in billing, clinical and scheduling). Every use case method has at least one test in all four modules.
- **Web layer tests**: `@WebMvcTest` with `MockMvc` and the real MapStruct mapper, covering response bodies, validation (400), not found (404), conflicts (409) and security (401).
- **Persistence tests**: `@DataJpaTest` on in-memory H2 covering entity/domain round trips, paging and name search of `PatientRepositoryImpl`. Not run against PostgreSQL or the Flyway migrations.
- **Security tests**: gateway and discovery-server have HTTP Basic security tests only.
- Run everything with `mvn -B verify` (or `./mvnw -B verify`) from this directory. The build also runs a Spotless style check (trailing whitespace, unused imports, final newline) in the `validate` phase; fix violations with `mvn spotless:apply`.
- **Stress Testing**: `stress-test.sh` posts patient registrations through the gateway (`URL`, `TOTAL_REQUESTS` and `CONCURRENT_REQUESTS` are configurable) and exits non-zero if any response is not 2xx.

## 📊 Monitoring & Debugging
- **Spring Boot Actuator**: Health, Info and Prometheus exposed at `/actuator` (authenticated except health).
- **Micrometer/Prometheus**: Real-time metric export for visualization.
- **Swagger UI**: Interactive API documentation at `/swagger-ui.html`.

## ⚖️ Load Balancing
- **Spring Cloud Gateway**: Implements client-side load balancing via **Spring Cloud LoadBalancer** using the `lb://` protocol for internal service calls.

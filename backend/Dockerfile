# La imagen del backend, en dos etapas (docker-compose.yml).

# 1) Compilar: Maven, con el Maven Wrapper del proyecto, arma el .jar. Las pruebas no se ejecutan aquí, sino en el CI.
FROM eclipse-temurin:21-jdk-noble AS compilar
WORKDIR /app
# Primero solo lo que define las dependencias: mientras pom.xml no cambie, Docker reusa esta capa y no las descarga
# de nuevo.
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src/ src/
RUN ./mvnw -B -q -DskipTests package

# 2) Ejecutar: solo Java (sin Maven ni el código), con un usuario sin permisos de administrador.
FROM eclipse-temurin:21-jre-noble
WORKDIR /app
RUN useradd --system --no-create-home mediapi
COPY --from=compilar /app/target/*.jar app.jar
USER mediapi
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]

FROM maven:3.9-eclipse-temurin-17@sha256:1a352420f7aba21f5ad08df31bab55f74c013fb491f1ae8ab1dd7ff9ed698584 AS deps
WORKDIR /app
COPY pom.xml .
# Külön rétegben töltődnek le a függőségek, így kódváltozásnál nem kell újra.
# A nyilvános tükör alkalmi hibája ne buktassa el az építést: legfeljebb háromszor próbáljuk.
RUN for i in 1 2 3; do mvn -q -B dependency:go-offline && exit 0; sleep $((i * 10)); done; exit 1
COPY src ./src

# A tesztek valódi PostgreSQL-t várnak (compose.test.yaml), ezért nem az építés részei.
FROM deps AS test
CMD ["mvn", "-B", "-ntp", "verify"]

FROM deps AS build
RUN mvn -q -B -ntp package -DskipTests \
 && java -Djarmode=tools -jar target/netbank-backend.jar extract --layers --launcher --destination /layers

FROM eclipse-temurin:17-jre-alpine@sha256:2b4113ae80e31f103b284dd3bc3e008add670cf8555417b5b289fa1128f2f0a3 AS runtime
ARG APP_VERSION=dev
ARG VCS_REF=unknown
LABEL org.opencontainers.image.version=$APP_VERSION org.opencontainers.image.revision=$VCS_REF
# A számlák és tranzakciók időbélyege magyar helyi idő.
ENV TZ=Europe/Budapest APP_VERSION=$APP_VERSION \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+ExitOnOutOfMemoryError"
RUN apk upgrade --no-cache && addgroup -g 10001 app && adduser -D -H -u 10001 -G app app
WORKDIR /app
COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./
USER 10001:10001
EXPOSE 8080 8081
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]

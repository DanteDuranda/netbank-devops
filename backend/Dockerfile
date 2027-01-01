FROM maven:3.10.2-eclipse-temurin-27@sha256:f290c21ed5f807f94c4d9cb4bfd7d73fa2be3b3905ee508130352935eea0e23f AS deps
WORKDIR /app
COPY pom.xml maven.sh ./
# Külön rétegben töltődnek le a függőségek, így kódváltozásnál nem kell újra.
RUN bash maven.sh -q dependency:go-offline
COPY src ./src

# A tesztek valódi PostgreSQL-t várnak (compose.test.yaml), ezért nem az építés részei.
FROM deps AS test
CMD ["bash", "maven.sh", "verify"]

FROM deps AS build
RUN bash maven.sh -q package -DskipTests \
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

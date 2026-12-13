package com.cinebook.apigateway.filter;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

@Component
public class RateLimiterFilter implements GlobalFilter, Ordered {

    private final WebClient webClient;

    public RateLimiterFilter(WebClient.Builder webClientBuilder, @Value("${services.rate-limiter-url}") String rateLimiterUrl) {
        this.webClient = webClientBuilder.baseUrl(rateLimiterUrl).build();
    }

    @Override
    public int getOrder() {
        return -1; // Runs SECOND (right after JWT check, before routing)
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String userId = exchange.getRequest().getHeaders().getFirst("X-User-Id");
        String clientIp = exchange.getRequest().getRemoteAddress() != null
                ? exchange.getRequest().getRemoteAddress().getAddress().getHostAddress()
                : "127.0.0.1";

        return webClient.get()
                .uri("/api/test")
                .header("X-User-Id", userId != null ? userId : clientIp)
                .header("X-Forwarded-For", clientIp)
                .exchangeToMono(response -> {
                    if (response.statusCode().is2xxSuccessful()) {
                        return chain.filter(exchange);
                    } else {
                        exchange.getResponse().setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
                        return exchange.getResponse().setComplete();
                    }
                });
    }
}

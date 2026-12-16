
const http = require("node:http");
const fs = require("node:fs");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
    resposta.writeHead(status, { "Content-Type": tipo });
    resposta.end(conteudo);
}

function carregarClientes() {
    const texto = fs.readFileSync(
        __dirname + "/dados/clientes.json", "utf-8"
    );
    return JSON.parse(texto);
}

function autenticar(codigo, senha) {
    const clientes = carregarClientes();

    for (let i = 0; i < clientes.length; i++) {
        const cliente = clientes[i];

        if (
            cliente["codigo do cliente"] === codigo &&
            cliente.senha === senha
        ) {
            return cliente;
        }
    }

    return null;
}

function escaparHTML(valor) {
    return String(valor ?? "-")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(cliente) {
    let linhas = "";
    let totalpedidos = 0;
    const setor = cliente.pedidos || [];

    for (let i = 0; i < setor.length; i++) {
        const d = setor[i];

        let media = "-";

        if (
            typeof d.pedido1 === "number" &&
            typeof d.pedido2 === "number"
        ) {
            media = (d.pedido1 + d.pedido2) / 2;
        }

        if (typeof d.gastos === "number") {
            totalpedidos += d.gastos;
        }

        let classe = "ok";

        if (typeof media === "number" && media < 7) {
            classe = "alerta";
        }

        linhas += `
        <tr>
            <td>${escaparHTML(d.nome)}</td>
            <td>${escaparHTML(d.pedido1)}</td>
            <td>${escaparHTML(d.pedido2)}</td>
            <td class="${classe}">
                ${typeof media === "number" ? media.toFixed(2) : media}
            </td>
            <td>${escaparHTML(d.gastos)}</td>
        </tr>`;
    }

    let html = fs.readFileSync(
        __dirname + "/paginas/portal.html", "utf-8"
    );

    html = html.replaceAll("{{NOME}}", escaparHTML(cliente.nome));
    html = html.replaceAll("{{SETOR}}", escaparHTML(cliente.setor));
    html = html.replaceAll(
        "{{TOTAL_PEDIDOS}}",
        escaparHTML(cliente["total de pedidos"])
    );
    html = html.replaceAll("{{QUANTIDADE}}", String(setor.length));
    html = html.replaceAll("{{VALORES}}", totalpedidos.toFixed(2));
    html = html.replaceAll("{{LINHAS}}", linhas);

    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";

    requisicao.setEncoding("utf8");

    requisicao.on("data", function (parte) {
        dados += parte;
    });

    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);
            const codigo = formulario.get("codigo");
            const senha = formulario.get("senha");

            const cliente = autenticar(codigo, senha);

            resposta.setHeader("Cache-Control", "no-store");

            if (cliente === null) {
                console.log("Acesso negado");

                enviarArquivo(
                    resposta,
                    "paginas/erro.html",
                    "text/html; charset=utf-8",
                    401
                );
            } else {
                console.log(
                    "Acesso autorizado: " + cliente["codigo do cliente"]
                );

                const html = gerarPortal(cliente);

                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });

                resposta.end(html);
            }
        } catch (erro) {
            console.error(erro);

            resposta.writeHead(500, {
                "Content-Type": "text/plain; charset=utf-8"
            });

            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {
    if (requisicao.method === "GET") {
        if (
            requisicao.url === "/" ||
            requisicao.url === "/index.html"
        ) {
            enviarArquivo(
                resposta,
                "index.html",
                "text/html; charset=utf-8"
            );
            return;
        } else if (requisicao.url === "/estilo.css") {
            enviarArquivo(
                resposta,
                "estilo.css",
                "text/css; charset=utf-8"
            );
            return;
        } else if (requisicao.url === "/app.js") {
            enviarArquivo(
                resposta,
                "app.js",
                "text/javascript; charset=utf-8"
            );
            return;
        }
    } else if (
        requisicao.method === "POST" &&
        requisicao.url === "/login"
    ) {
        processarLogin(requisicao, resposta);
        return;
    }

    resposta.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8"
    });

    resposta.end("Página não encontrada");
});

servidor.listen(3000, "127.0.0.1");
console.log("Servidor iniciado em http://localhost:3000");

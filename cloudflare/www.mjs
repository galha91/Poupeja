/* www.poupejá.com: tudo para o endereço principal, com o mesmo caminho. */
export default {
  fetch(request) {
    const u = new URL(request.url);
    return Response.redirect(`https://xn--poupej-uta.com${u.pathname}${u.search}`, 308);
  },
};

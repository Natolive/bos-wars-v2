# Le jeu compilé (dist/, produit par la CI), servi en HTTP ; le Caddy du serveur ajoute le HTTPS.
FROM caddy:2.11.7-alpine
COPY dist /srv
CMD ["caddy", "file-server", "--root", "/srv", "--listen", ":3000"]

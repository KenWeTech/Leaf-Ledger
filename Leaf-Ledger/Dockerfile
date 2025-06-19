# Use official Node.js LTS image
FROM node:20

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --omit=dev

# public directory explicitly
RUN mkdir -p public

# **Explicitly create the 'data' directory**
RUN mkdir -p data

# **Explicitly create the 'ssl' directory**
RUN mkdir -p ssl

# **Explicitly create the 'upload' directory**
RUN mkdir -p upload

# Copy the rest of the application
COPY . .

# Expose the port your server runs on (adjust if different)
EXPOSE 7000

# Start the app
CMD [ "node", "server.js" ]
